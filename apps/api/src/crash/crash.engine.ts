import {
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { performance } from 'node:perf_hooks';
import { Subject } from 'rxjs';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { crashBets, crashRounds, wallets } from '../database/schema';
import { HouseService } from '../house/house.service';
import { postTransfer } from '../ledger/ledger-core';
import {
  BETTING_MS,
  COOLDOWN_MS,
  GROWTH_PER_MS,
  crashPointFromSeed,
  hashSeed,
  multiplierAt,
  newSeed,
  timeForMultiplier,
} from './crash.math';

type Phase = 'idle' | 'betting' | 'starting' | 'running' | 'crashed';

export interface EngineEvent {
  event: string;
  data: unknown;
  // Set = only this player's browser gets it. Not set = every connected player.
  userId?: string;
}

export interface LiveBet {
  betId: string;
  userId: string;
  username: string;
  walletId: string;
  houseWalletId: string; // the house wallet that took this bet also pays its win
  bet: bigint;
  autoX100: number | null;
  cashing: boolean; // a cash-out is in progress (blocks duplicates)
  cashoutX100: number | null;
  payout: bigint | null;
}

export interface RecentCrash {
  roundNumber: number;
  crashPoint: number;
  serverSeed: string;
  serverSeedHash: string;
}

type Timer = ReturnType<typeof setTimeout>;

@Injectable()
export class CrashEngine implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(CrashEngine.name);

  // The gateway listens to this and forwards everything to the browsers
  readonly events = new Subject<EngineEvent>();

  private stopped = false;
  private phase: Phase = 'idle';
  private round: {
    id: string;
    number: number;
    seed: string;
    hash: string;
    crashPoint: number;
    crashTimeMs: number;
  } | null = null;
  private bettingEndsAt = 0;
  private startedPerf = 0; // monotonic clock, used to judge cash-outs
  private startedEpoch = 0; // wall clock, sent to browsers

  private bets = new Map<string, LiveBet>(); // userId -> bet in the current round
  private reserved = new Set<string>(); // userIds with a bet being placed right now
  private inflight = new Set<Promise<unknown>>(); // bets/cash-outs still writing to the database
  private autoTimers = new Set<Timer>();
  private recent: RecentCrash[] = [];

  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly house: HouseService,
  ) {}

  // ---------- Lifecycle ----------

  async onModuleInit() {
    await this.house.ready();
    await this.recoverOrphans();

    this.recent = await this.db
      .select({
        roundNumber: crashRounds.roundNumber,
        crashPoint: crashRounds.crashPoint,
        serverSeed: crashRounds.serverSeed,
        serverSeedHash: crashRounds.serverSeedHash,
      })
      .from(crashRounds)
      .where(eq(crashRounds.status, 'crashed'))
      .orderBy(desc(crashRounds.roundNumber))
      .limit(20);

    void this.loop();
  }

  onModuleDestroy() {
    this.stopped = true;
    this.clearAutoTimers();
  }

  // ---------- Public: what the controller and gateway use ----------

  // forUserId: the "bets" list only ever contains that player's own bet
  snapshot(forUserId?: string) {
    const r = this.round;
    return {
      phase: this.phase,
      serverNow: Date.now(),
      // Only the fingerprint is ever shown before the crash
      round: r ? { roundId: r.id, roundNumber: r.number, serverSeedHash: r.hash } : null,
      bettingEndsAt: this.phase === 'betting' ? this.bettingEndsAt : null,
      startedAt: this.phase === 'running' ? this.startedEpoch : null,
      growthPerMs: GROWTH_PER_MS,
      crashPoint: this.phase === 'crashed' && r ? r.crashPoint : null,
      bets: [...this.bets.values()]
        .filter((b) => b.userId === forUserId)
        .map((b) => ({
          username: b.username,
          bet: b.bet.toString(),
          cashoutX100: b.cashoutX100,
          payout: b.payout === null ? null : b.payout.toString(),
        })),
      recent: this.recent,
    };
  }

  async placeBet(user: AuthUser, amount: number, autoCashout: number | undefined) {
    const round = this.round;
    if (this.phase !== 'betting' || !round) {
      throw new UnprocessableEntityException('Betting is closed. Wait for the next round.');
    }
    // Reserved synchronously, so a double click can't slip two bets through
    if (this.reserved.has(user.id)) {
      throw new ConflictException('You already have a bet in this round');
    }
    this.reserved.add(user.id);

    const work = (async () => {
      try {
        const [wallet] = await this.db
          .select({ id: wallets.id })
          .from(wallets)
          .where(eq(wallets.userId, user.id))
          .limit(1);
        if (!wallet) throw new NotFoundException('Wallet not found');

        const bet = BigInt(amount);
        const autoX100 = autoCashout === undefined ? null : Math.round(autoCashout * 100);
        const houseWalletId = this.house.forUser(user.id);

        const { row, balance } = await this.db.transaction(async (tx) => {
          // Stake goes from the player to their house wallet, in the same transaction as the bet record
          const t = await postTransfer(tx, {
            type: 'bet',
            fromWalletId: wallet.id,
            toWalletId: houseWalletId,
            amount: bet,
            createdBy: user.id,
            metadata: { game: 'crash', roundId: round.id },
          });
          const [row] = await tx
            .insert(crashBets)
            .values({
              roundId: round.id,
              userId: user.id,
              bet,
              autoCashoutX100: autoX100,
              betTransactionId: t.transactionId,
            })
            .returning({ id: crashBets.id });
          return { row, balance: t.fromBalance };
        });

        this.bets.set(user.id, {
          betId: row.id,
          userId: user.id,
          username: user.username,
          walletId: wallet.id,
          houseWalletId,
          bet,
          autoX100,
          cashing: false,
          cashoutX100: null,
          payout: null,
        });
        // Private: only this player's browser gets it
        this.emit('crash:bet', { username: user.username, bet: bet.toString() }, user.id);

        return {
          roundNumber: round.number,
          bet: bet.toString(),
          autoCashoutX100: autoX100,
          balance: balance.toString(),
        };
      } catch (err) {
        this.reserved.delete(user.id);
        throw err;
      }
    })();

    this.track(work);
    return work;
  }

  async cashout(user: AuthUser) {
    const round = this.round;
    if (this.phase !== 'running' || !round) {
      throw new UnprocessableEntityException('No round is running right now');
    }
    const live = this.bets.get(user.id);
    if (!live) throw new NotFoundException('You have no bet in this round');
    if (live.cashing || live.cashoutX100 !== null) {
      throw new ConflictException('Already cashed out');
    }

    // The SERVER's clock decides the multiplier, never the player's screen
    const elapsed = performance.now() - this.startedPerf;
    if (elapsed >= round.crashTimeMs) {
      throw new UnprocessableEntityException('Too late, the round already crashed');
    }
    const x100 = Math.max(100, Math.min(multiplierAt(elapsed), round.crashPoint));
    return this.settleCashout(live, x100);
  }

  // ---------- The game loop ----------

  private async loop() {
    while (!this.stopped) {
      try {
        await this.runRound();
      } catch (err) {
        this.log.error(`Round failed: ${err instanceof Error ? err.message : String(err)}`);
        this.phase = 'idle';
        this.clearAutoTimers();
        try {
          await this.recoverOrphans(); // give stakes back for the broken round
        } catch (e) {
          this.log.error(`Recovery failed: ${e instanceof Error ? e.message : String(e)}`);
        }
        this.bets.clear();
        this.reserved.clear();
        await this.sleep(2000);
      }
    }
  }

  private async runRound() {
    const seed = newSeed();
    const hash = hashSeed(seed);
    const crashPoint = crashPointFromSeed(seed);

    const [row] = await this.db
      .insert(crashRounds)
      .values({ serverSeed: seed, serverSeedHash: hash, crashPoint })
      .returning({ id: crashRounds.id, roundNumber: crashRounds.roundNumber });

    const round = {
      id: row.id,
      number: row.roundNumber,
      seed,
      hash,
      crashPoint,
      crashTimeMs: timeForMultiplier(crashPoint),
    };
    this.round = round;
    this.bets.clear();
    this.reserved.clear();

    // 1. Betting window
    this.phase = 'betting';
    this.bettingEndsAt = Date.now() + BETTING_MS;
    this.emit('crash:betting', {
      roundId: round.id,
      roundNumber: round.number,
      serverSeedHash: hash,
      bettingEndsAt: this.bettingEndsAt,
      serverNow: Date.now(),
    });
    await this.sleep(BETTING_MS);

    // 2. Lock the bets, wait for the ones still being saved
    this.phase = 'starting';
    await Promise.allSettled([...this.inflight]);
    await this.db
      .update(crashRounds)
      .set({ status: 'running', startedAt: new Date() })
      .where(eq(crashRounds.id, round.id));

    // 3. The elevator starts rising
    this.startedPerf = performance.now();
    this.startedEpoch = Date.now();
    this.phase = 'running';
    this.emit('crash:started', {
      roundId: round.id,
      startedAt: this.startedEpoch,
      serverNow: Date.now(),
      growthPerMs: GROWTH_PER_MS,
    });

    // Auto cash-outs fire at exactly their floor. They are scheduled before the
    // crash timer, so a tie goes to the player.
    for (const live of this.bets.values()) {
      if (live.autoX100 !== null && live.autoX100 <= round.crashPoint) {
        const timer = setTimeout(() => {
          this.autoTimers.delete(timer);
          void this.autoCashout(live);
        }, Math.ceil(timeForMultiplier(live.autoX100)));
        this.autoTimers.add(timer);
      }
    }
    await this.sleep(Math.ceil(round.crashTimeMs));

    // 4. Crash
    this.phase = 'crashed';
    this.emit('crash:crashed', {
      roundId: round.id,
      roundNumber: round.number,
      crashPoint: round.crashPoint,
      serverSeed: seed,
      serverSeedHash: hash,
    });
    await Promise.allSettled([...this.inflight]); // cash-outs accepted before the crash finish first
    this.clearAutoTimers();

    await this.db.transaction(async (tx) => {
      // Everyone still inside loses. Their stake is already with the house.
      await tx
        .update(crashBets)
        .set({ payout: 0n, settledAt: new Date() })
        .where(and(eq(crashBets.roundId, round.id), isNull(crashBets.settledAt)));
      await tx
        .update(crashRounds)
        .set({ status: 'crashed', crashedAt: new Date() })
        .where(eq(crashRounds.id, round.id));
    });

    this.recent = [
      {
        roundNumber: round.number,
        crashPoint: round.crashPoint,
        serverSeed: seed,
        serverSeedHash: hash,
      },
      ...this.recent,
    ].slice(0, 20);

    await this.sleep(COOLDOWN_MS);
  }

  // ---------- Cash-outs ----------

  private async autoCashout(live: LiveBet) {
    if (live.cashing || live.cashoutX100 !== null || live.autoX100 === null) return;
    try {
      await this.settleCashout(live, live.autoX100);
    } catch (err) {
      this.log.error(`Auto cash-out failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private settleCashout(live: LiveBet, x100: number) {
    const round = this.round;
    if (!round) throw new InternalServerErrorException('No active round');
    live.cashing = true;

    const work = (async () => {
      try {
        const payout = (live.bet * BigInt(x100)) / 100n;
        const balance = await this.db.transaction(async (tx) => {
          const t = await postTransfer(tx, {
            type: 'win',
            fromWalletId: live.houseWalletId,
            toWalletId: live.walletId,
            amount: payout,
            createdBy: live.userId,
            metadata: { game: 'crash', roundId: round.id, cashoutX100: x100 },
          });
          await tx
            .update(crashBets)
            .set({
              cashoutX100: x100,
              payout,
              winTransactionId: t.transactionId,
              settledAt: new Date(),
            })
            .where(and(eq(crashBets.id, live.betId), isNull(crashBets.settledAt)));
          return t.toBalance;
        });

        live.cashoutX100 = x100;
        live.payout = payout;
        // Private: only this player's browser gets it
        this.emit(
          'crash:cashout',
          { username: live.username, cashoutX100: x100, payout: payout.toString() },
          live.userId,
        );
        return {
          roundNumber: round.number,
          multiplierX100: x100,
          payout: payout.toString(),
          balance: balance.toString(),
        };
      } catch (err) {
        live.cashing = false;
        throw err;
      }
    })();

    this.track(work);
    return work;
  }

  // ---------- Recovery after a restart ----------

  // If the server stopped mid-round, any unsettled stake is refunded and the round is voided
  private async recoverOrphans() {
    const orphans = await this.db
      .select()
      .from(crashRounds)
      .where(inArray(crashRounds.status, ['betting', 'running']));

    for (const round of orphans) {
      const open = await this.db
        .select()
        .from(crashBets)
        .where(and(eq(crashBets.roundId, round.id), isNull(crashBets.settledAt)));

      for (const b of open) {
        await this.db.transaction(async (tx) => {
          const [w] = await tx
            .select({ id: wallets.id })
            .from(wallets)
            .where(eq(wallets.userId, b.userId))
            .limit(1);
          if (!w) return;
          await postTransfer(tx, {
            type: 'refund',
            fromWalletId: this.house.forUser(b.userId),
            toWalletId: w.id,
            amount: b.bet,
            createdBy: b.userId,
            metadata: { game: 'crash', roundId: round.id, reason: 'round interrupted' },
          });
          await tx
            .update(crashBets)
            .set({ payout: b.bet, settledAt: new Date() })
            .where(and(eq(crashBets.id, b.id), isNull(crashBets.settledAt)));
        });
      }

      await this.db
        .update(crashRounds)
        .set({ status: 'voided' })
        .where(eq(crashRounds.id, round.id));
      this.log.warn(`Round ${round.roundNumber} was interrupted: ${open.length} stake(s) refunded`);
    }
  }

  // ---------- Helpers ----------

  private emit(event: string, data: unknown, userId?: string) {
    this.events.next({ event, data, userId });
  }

  // Remember work that is still writing to the database, so we can wait for it
  private track(p: Promise<unknown>) {
    this.inflight.add(p);
    const done = () => {
      this.inflight.delete(p);
    };
    p.then(done, done);
  }

  private clearAutoTimers() {
    for (const t of this.autoTimers) clearTimeout(t);
    this.autoTimers.clear();
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => {
      const t = setTimeout(resolve, ms);
      t.unref();
    });
  }
}