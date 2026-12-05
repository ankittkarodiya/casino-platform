import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { fairSeeds, gameRounds, wallets } from '../database/schema';
import { postTransfer } from '../ledger/ledger-core';
import { rollFor } from './fair';
import { FairService } from './fair.service';
import {
  payoutFor,
  resolveCoinflip,
  resolveDice,
  type Resolution,
} from './games.logic';

type GameName = 'coinflip' | 'dice';

interface PlayInput {
  user: AuthUser;
  game: GameName;
  bet: number;
  params: Record<string, string | number>;
  resolve: (roll: number) => Resolution;
  idempotencyKey?: string;
}

// Same params in a different key order must still compare equal
function canonical(obj: unknown): string {
  const o = obj as Record<string, unknown>;
  return JSON.stringify(
    Object.keys(o)
      .sort()
      .map((k) => [k, o[k]]),
  );
}

@Injectable()
export class GamesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly fair: FairService,
  ) {}

  coinflip(
    user: AuthUser,
    dto: { bet: number; choice: 'heads' | 'tails' },
    idempotencyKey?: string,
  ) {
    return this.play({
      user,
      game: 'coinflip',
      bet: dto.bet,
      params: { choice: dto.choice },
      resolve: (roll) => resolveCoinflip(dto.choice, roll),
      idempotencyKey,
    });
  }

  dice(
    user: AuthUser,
    dto: { bet: number; direction: 'under' | 'over'; target: number },
    idempotencyKey?: string,
  ) {
    return this.play({
      user,
      game: 'dice',
      bet: dto.bet,
      params: { direction: dto.direction, target: dto.target },
      resolve: (roll) => resolveDice(dto.direction, dto.target, roll),
      idempotencyKey,
    });
  }

  async history(user: AuthUser) {
    const rows = await this.db
      .select({
        id: gameRounds.id,
        game: gameRounds.game,
        bet: gameRounds.bet,
        payout: gameRounds.payout,
        params: gameRounds.params,
        result: gameRounds.result,
        nonce: gameRounds.nonce,
        createdAt: gameRounds.createdAt,
        serverSeedHash: fairSeeds.serverSeedHash,
        clientSeed: fairSeeds.clientSeed,
        serverSeed: fairSeeds.serverSeed,
        revealedAt: fairSeeds.revealedAt,
      })
      .from(gameRounds)
      .innerJoin(fairSeeds, eq(fairSeeds.id, gameRounds.seedId))
      .where(eq(gameRounds.userId, user.id))
      .orderBy(desc(gameRounds.createdAt))
      .limit(50);

    return rows.map((r) => {
      const result = r.result as { roll: number; won: boolean };
      return {
        roundId: r.id,
        game: r.game,
        bet: r.bet.toString(),
        payout: r.payout.toString(),
        won: result.won,
        roll: (result.roll / 100).toFixed(2),
        params: r.params,
        fair: {
          serverSeedHash: r.serverSeedHash,
          clientSeed: r.clientSeed,
          nonce: r.nonce,
          // The secret only appears once its seed pair has been rotated
          serverSeed: r.revealedAt ? r.serverSeed : null,
        },
        createdAt: r.createdAt,
      };
    });
  }

  // ---------- The core: one bet, one transaction ----------

  private async play(input: PlayInput) {
    const { user, game, params } = input;

    if (input.idempotencyKey && input.idempotencyKey.length > 100) {
      throw new BadRequestException('Idempotency-Key is too long (max 100)');
    }
    const key = input.idempotencyKey ? `${user.id}:${input.idempotencyKey}` : null;
    const bet = BigInt(input.bet);

    const [playerWallet] = await this.db
      .select({ id: wallets.id })
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);
    const [houseWallet] = await this.db
      .select({ id: wallets.id })
      .from(wallets)
      .where(eq(wallets.isSystem, true))
      .limit(1);
    if (!playerWallet || !houseWallet) {
      throw new InternalServerErrorException('Wallet missing');
    }

    return this.db.transaction(async (tx) => {
      // 1. Lock this player's seed row: their bets now take turns, nonces never clash
      const seed = await this.fair.lockActiveSeed(tx, user.id);

      // 2. Duplicate request? Return the original round instead of betting again
      if (key) {
        const [existing] = await tx
          .select()
          .from(gameRounds)
          .where(eq(gameRounds.idempotencyKey, key))
          .limit(1);

        if (existing) {
          const same =
            existing.game === game &&
            existing.bet === bet &&
            canonical(existing.params) === canonical(params);
          if (!same) {
            throw new ConflictException(
              'Idempotency-Key was already used for a different bet',
            );
          }
          const [oldSeed] = await tx
            .select()
            .from(fairSeeds)
            .where(eq(fairSeeds.id, existing.seedId))
            .limit(1);
          return { replayed: true, ...this.view(existing, oldSeed) };
        }
      }

      // 3. The roll comes only from the sealed secret + client seed + counter
      const roll = rollFor(seed.serverSeed, seed.clientSeed, seed.nonce);
      const outcome = input.resolve(roll);
      const payout = outcome.won ? payoutFor(bet, outcome.winningOutcomes) : 0n;
      const meta = { game, nonce: seed.nonce };

      // 4. Stake goes to the house; throws "Insufficient balance" (and rolls
      //    everything back, including the nonce) if the player can't afford it
      const betTx = await postTransfer(tx, {
        type: 'bet',
        fromWalletId: playerWallet.id,
        toWalletId: houseWallet.id,
        amount: bet,
        createdBy: user.id,
        metadata: meta,
      });
      let balance = betTx.fromBalance;

      // 5. A win pays back from the house
      let winTransactionId: string | null = null;
      if (payout > 0n) {
        const winTx = await postTransfer(tx, {
          type: 'win',
          fromWalletId: houseWallet.id,
          toWalletId: playerWallet.id,
          amount: payout,
          createdBy: user.id,
          metadata: meta,
        });
        balance = winTx.toBalance;
        winTransactionId = winTx.transactionId;
      }

      // 6. Use up this nonce
      await tx
        .update(fairSeeds)
        .set({ nonce: seed.nonce + 1 })
        .where(eq(fairSeeds.id, seed.id));

      // 7. Record the round
      const [round] = await tx
        .insert(gameRounds)
        .values({
          userId: user.id,
          game,
          seedId: seed.id,
          nonce: seed.nonce,
          bet,
          payout,
          params,
          result: { roll, won: outcome.won },
          idempotencyKey: key,
          betTransactionId: betTx.transactionId,
          winTransactionId,
        })
        .returning();

      return {
        replayed: false,
        ...this.view(round, seed),
        balance: balance.toString(),
      };
    });
  }

  private view(
    round: typeof gameRounds.$inferSelect,
    seed: { serverSeedHash: string; clientSeed: string },
  ) {
    const result = round.result as { roll: number; won: boolean };
    return {
      roundId: round.id,
      game: round.game,
      bet: round.bet.toString(),
      payout: round.payout.toString(),
      won: result.won,
      roll: (result.roll / 100).toFixed(2),
      params: round.params,
      fair: {
        serverSeedHash: seed.serverSeedHash,
        clientSeed: seed.clientSeed,
        nonce: round.nonce,
      },
      createdAt: round.createdAt,
    };
  }
}