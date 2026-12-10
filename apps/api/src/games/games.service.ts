import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { fairSeeds, gameRounds, wallets } from '../database/schema';
import { HouseService } from '../house/house.service';
import { postTransfer } from '../ledger/ledger-core';
import { hmacHex } from './fair';
import { FairService } from './fair.service';
import {
  settleCoinflip,
  settleDice,
  settleLimbo,
  settleRoulette,
  settleSlots,
  type RouletteKind,
  type Settled,
} from './games.logic';

type GameName = 'coinflip' | 'dice' | 'limbo' | 'roulette' | 'slots';

interface PlayInput {
  user: AuthUser;
  game: GameName;
  bet: number;
  params: Record<string, string | number>;
  // Turns this bet's secret numbers (an HMAC hex string) into a result and a payout
  settle: (hex: string, bet: bigint) => Settled;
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
    private readonly house: HouseService,
  ) {}

  coinflip(user: AuthUser, dto: { bet: number; choice: 'heads' | 'tails' }, idempotencyKey?: string) {
    return this.play({
      user,
      game: 'coinflip',
      bet: dto.bet,
      params: { choice: dto.choice },
      settle: (hex, bet) => settleCoinflip(hex, bet, dto.choice),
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
      settle: (hex, bet) => settleDice(hex, bet, dto.direction, dto.target),
      idempotencyKey,
    });
  }

  limbo(user: AuthUser, dto: { bet: number; target: number }, idempotencyKey?: string) {
    const targetX100 = Math.round(dto.target * 100);
    return this.play({
      user,
      game: 'limbo',
      bet: dto.bet,
      params: { targetX100 },
      settle: (hex, bet) => settleLimbo(hex, bet, targetX100),
      idempotencyKey,
    });
  }

  roulette(
    user: AuthUser,
    dto: { bet: number; kind: RouletteKind; number?: number },
    idempotencyKey?: string,
  ) {
    if (dto.kind === 'straight' && dto.number === undefined) {
      throw new BadRequestException('Pick a number from 0 to 36 for a straight bet');
    }
    const pick = dto.kind === 'straight' ? dto.number : undefined;
    return this.play({
      user,
      game: 'roulette',
      bet: dto.bet,
      params: pick === undefined ? { kind: dto.kind } : { kind: dto.kind, number: pick },
      settle: (hex, bet) => settleRoulette(hex, bet, dto.kind, pick),
      idempotencyKey,
    });
  }

  slots(user: AuthUser, dto: { bet: number }, idempotencyKey?: string) {
    return this.play({
      user,
      game: 'slots',
      bet: dto.bet,
      params: {},
      settle: (hex, bet) => settleSlots(hex, bet),
      idempotencyKey,
    });
  }

  async history(user: AuthUser, q: { game?: string; limit: number; offset: number }) {
    const where = q.game
      ? and(eq(gameRounds.userId, user.id), eq(gameRounds.game, q.game))
      : eq(gameRounds.userId, user.id);

    const [rows, counted] = await Promise.all([
      this.db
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
        .where(where)
        .orderBy(desc(gameRounds.createdAt))
        .limit(q.limit)
        .offset(q.offset),
      this.db.select({ total: sql<number>`count(*)::int` }).from(gameRounds).where(where),
    ]);

    return {
      rows: rows.map((r) => {
        const result = r.result as { won: boolean; roll?: number; summary?: string };
        return {
          roundId: r.id,
          game: r.game,
          bet: r.bet.toString(),
          payout: r.payout.toString(),
          won: result.won,
          roll: result.roll === undefined ? null : (result.roll / 100).toFixed(2),
          summary: result.summary ?? null,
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
      }),
      total: counted[0].total,
    };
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

    // Each player is tied to one house wallet, so bets from different players don't queue
    const houseWallet = { id: this.house.forUser(user.id) };
    if (!playerWallet) {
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
            throw new ConflictException('Idempotency-Key was already used for a different bet');
          }
          const [oldSeed] = await tx
            .select()
            .from(fairSeeds)
            .where(eq(fairSeeds.id, existing.seedId))
            .limit(1);
          return { replayed: true, ...this.view(existing, oldSeed) };
        }
      }

      // 3. The result comes only from the sealed secret + client seed + counter
      const hex = hmacHex(seed.serverSeed, seed.clientSeed, seed.nonce);
      const settled = input.settle(hex, bet);
      const payout = settled.payout;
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
          result: { ...settled.result, won: settled.won },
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
    const result = round.result as { won: boolean; roll?: number; summary?: string } & Record<string, unknown>;
    return {
      roundId: round.id,
      game: round.game,
      bet: round.bet.toString(),
      payout: round.payout.toString(),
      won: result.won,
      roll: result.roll === undefined ? null : (result.roll / 100).toFixed(2),
      summary: result.summary ?? null,
      outcome: result, // the full result: number, color, reels, drawn multiplier...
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