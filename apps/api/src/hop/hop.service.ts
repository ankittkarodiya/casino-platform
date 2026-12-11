import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { fairSeeds, gameRounds, hopGames, wallets } from '../database/schema';
import { FairService } from '../games/fair.service';
import { HouseService } from '../house/house.service';
import { postTransfer, type Tx } from '../ledger/ledger-core';
import {
  DIFFICULTIES,
  MAX_STEPS,
  isHazard,
  ladder,
  multiplierX100,
  type Difficulty,
} from './hop.logic';

type HopRow = typeof hopGames.$inferSelect;
type SeedView = { serverSeedHash: string; clientSeed: string };

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === '23505' || e?.cause?.code === '23505';
}

@Injectable()
export class HopService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly fair: FairService,
    private readonly house: HouseService,
  ) {}

  // The game in progress, so a player can come back to it after closing the page
  async active(user: AuthUser) {
    const [g] = await this.db
      .select()
      .from(hopGames)
      .where(and(eq(hopGames.userId, user.id), eq(hopGames.status, 'active')))
      .limit(1);
    if (!g) return null;
    const [seed] = await this.db.select().from(fairSeeds).where(eq(fairSeeds.id, g.seedId)).limit(1);
    return this.view(g, seed);
  }

  async start(user: AuthUser, dto: { bet: number; difficulty: Difficulty }) {
    const bet = BigInt(dto.bet);
    const [playerWallet] = await this.db
      .select({ id: wallets.id })
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);
    if (!playerWallet) throw new InternalServerErrorException('Wallet missing');
    const houseWalletId = this.house.forUser(user.id);

    try {
      return await this.db.transaction(async (tx) => {
        const seed = await this.fair.lockActiveSeed(tx, user.id);

        // The stake goes to the house, in the same transaction as the game
        const betTx = await postTransfer(tx, {
          type: 'bet',
          fromWalletId: playerWallet.id,
          toWalletId: houseWalletId,
          amount: bet,
          createdBy: user.id,
          metadata: { game: 'hop', nonce: seed.nonce },
        });
        await tx.update(fairSeeds).set({ nonce: seed.nonce + 1 }).where(eq(fairSeeds.id, seed.id));

        const [g] = await tx
          .insert(hopGames)
          .values({
            userId: user.id,
            seedId: seed.id,
            nonce: seed.nonce,
            difficulty: dto.difficulty,
            bet,
            betTransactionId: betTx.transactionId,
          })
          .returning();

        return this.view(g, seed, betTx.fromBalance);
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('You already have a game in progress');
      }
      throw err;
    }
  }

  async step(user: AuthUser) {
    return this.db.transaction(async (tx) => {
      const g = await this.lockActive(tx, user.id); // hops take turns, never run twice at once
      const seed = await this.seedOf(tx, g.seedId);
      const d = g.difficulty as Difficulty;
      const hop = g.steps + 1;

      if (isHazard(seed.serverSeed, seed.clientSeed, g.nonce, hop, d)) {
        const ended = await this.finish(tx, g, {
          steps: g.steps,
          payout: 0n,
          winTxId: null,
          status: 'busted',
          hitStep: hop,
        });
        return { safe: false, game: this.view(ended, seed) };
      }

      // Reached the far side of the road: cashed out automatically
      if (hop >= MAX_STEPS) {
        return { safe: true, game: await this.payout(tx, user, g, seed, hop) };
      }

      const [updated] = await tx
        .update(hopGames)
        .set({ steps: hop })
        .where(eq(hopGames.id, g.id))
        .returning();
      return { safe: true, game: this.view(updated, seed) };
    });
  }

  async cashout(user: AuthUser) {
    return this.db.transaction(async (tx) => {
      const g = await this.lockActive(tx, user.id);
      if (g.steps < 1) throw new BadRequestException('Hop at least once before cashing out');
      const seed = await this.seedOf(tx, g.seedId);
      return this.payout(tx, user, g, seed, g.steps);
    });
  }

  // ---------- helpers ----------

  private async lockActive(tx: Tx, userId: string): Promise<HopRow> {
    const [g] = await tx
      .select()
      .from(hopGames)
      .where(and(eq(hopGames.userId, userId), eq(hopGames.status, 'active')))
      .limit(1)
      .for('update');
    if (!g) throw new NotFoundException('No game in progress');
    return g;
  }

  private async seedOf(tx: Tx, seedId: string) {
    const [s] = await tx.select().from(fairSeeds).where(eq(fairSeeds.id, seedId)).limit(1);
    if (!s) throw new InternalServerErrorException('Seed missing');
    return s;
  }

  private async payout(
    tx: Tx,
    user: AuthUser,
    g: HopRow,
    seed: SeedView,
    steps: number,
  ) {
    const d = g.difficulty as Difficulty;
    const payout = (g.bet * BigInt(multiplierX100(d, steps))) / 100n;

    const [w] = await tx
      .select({ id: wallets.id })
      .from(wallets)
      .where(eq(wallets.userId, user.id))
      .limit(1);
    if (!w) throw new InternalServerErrorException('Wallet missing');

    // The same house wallet that took the stake pays the win
    const winTx = await postTransfer(tx, {
      type: 'win',
      fromWalletId: this.house.forUser(user.id),
      toWalletId: w.id,
      amount: payout,
      createdBy: user.id,
      metadata: { game: 'hop', nonce: g.nonce },
    });

    const ended = await this.finish(tx, g, {
      steps,
      payout,
      winTxId: winTx.transactionId,
      status: 'cashed',
    });
    return this.view(ended, seed, winTx.toBalance);
  }

  // Close the game and write its summary into game_rounds, so History and stats include it
  private async finish(
    tx: Tx,
    g: HopRow,
    o: {
      steps: number;
      payout: bigint;
      winTxId: string | null;
      status: 'cashed' | 'busted';
      hitStep?: number;
    },
  ) {
    const d = g.difficulty as Difficulty;
    const summary =
      o.status === 'cashed'
        ? `Cashed out after ${o.steps} hop${o.steps === 1 ? '' : 's'} (${(multiplierX100(d, o.steps) / 100).toFixed(2)}×)`
        : `Hit a car on hop ${o.hitStep}`;

    const [ended] = await tx
      .update(hopGames)
      .set({
        status: o.status,
        steps: o.steps,
        payout: o.payout,
        winTransactionId: o.winTxId,
        endedAt: new Date(),
      })
      .where(eq(hopGames.id, g.id))
      .returning();

    await tx.insert(gameRounds).values({
      userId: g.userId,
      game: 'hop',
      seedId: g.seedId,
      nonce: g.nonce,
      bet: g.bet,
      payout: o.payout,
      params: { difficulty: g.difficulty },
      result: { won: o.payout > g.bet, steps: o.steps, difficulty: g.difficulty, summary },
      betTransactionId: g.betTransactionId,
      winTransactionId: o.winTxId,
    });

    return ended;
  }

  // What the browser needs. The secret is never in here.
  private view(g: HopRow, seed: SeedView, balance?: bigint) {
    const d = g.difficulty as Difficulty;
    const { num, den } = DIFFICULTIES[d];
    return {
      id: g.id,
      difficulty: d,
      bet: g.bet.toString(),
      steps: g.steps,
      status: g.status as 'active' | 'cashed' | 'busted',
      maxSteps: MAX_STEPS,
      multiplierX100: multiplierX100(d, g.steps),
      nextMultiplierX100: g.steps < MAX_STEPS ? multiplierX100(d, g.steps + 1) : null,
      survivalPct: Math.round((num / den) * 1000) / 10,
      ladder: ladder(d),
      payout: g.payout === null ? null : g.payout.toString(),
      fair: { serverSeedHash: seed.serverSeedHash, clientSeed: seed.clientSeed, nonce: g.nonce },
      balance: balance === undefined ? undefined : balance.toString(),
    };
  }
}