import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { crashBets, crashRounds } from '../database/schema';

@Injectable()
export class CrashService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // Finished rounds only, so their secrets are already public
  history() {
    return this.db
      .select({
        roundNumber: crashRounds.roundNumber,
        crashPoint: crashRounds.crashPoint,
        serverSeed: crashRounds.serverSeed,
        serverSeedHash: crashRounds.serverSeedHash,
        crashedAt: crashRounds.crashedAt,
      })
      .from(crashRounds)
      .where(eq(crashRounds.status, 'crashed'))
      .orderBy(desc(crashRounds.roundNumber))
      .limit(20);
  }

  async myBets(userId: string) {
    const rows = await this.db
      .select({
        id: crashBets.id,
        roundNumber: crashRounds.roundNumber,
        bet: crashBets.bet,
        cashoutX100: crashBets.cashoutX100,
        payout: crashBets.payout,
        createdAt: crashBets.createdAt,
        roundStatus: crashRounds.status,
        crashPoint: crashRounds.crashPoint,
      })
      .from(crashBets)
      .innerJoin(crashRounds, eq(crashRounds.id, crashBets.roundId))
      .where(eq(crashBets.userId, userId))
      .orderBy(desc(crashBets.createdAt))
      .limit(30);

    return rows.map((r) => ({
      id: r.id,
      roundNumber: r.roundNumber,
      bet: r.bet.toString(),
      cashoutX100: r.cashoutX100,
      payout: r.payout === null ? null : r.payout.toString(),
      status: r.roundStatus,
      // Never reveal the crash point of a round that hasn't finished
      crashPoint: r.roundStatus === 'crashed' ? r.crashPoint : null,
      createdAt: r.createdAt,
    }));
  }
}