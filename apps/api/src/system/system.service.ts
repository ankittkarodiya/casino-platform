import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { performance } from 'node:perf_hooks';
import { CrashEngine } from '../crash/crash.engine';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';

@Injectable()
export class SystemService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly engine: CrashEngine,
  ) {}

  async status() {
    const t0 = performance.now();
    let dbOk = true;
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      dbOk = false;
    }
    const latencyMs = Math.round(performance.now() - t0);

    const snap = this.engine.snapshot();
    return {
      api: { ok: true, uptimeSeconds: Math.round(process.uptime()) },
      database: { ok: dbOk, latencyMs },
      gameEngine: {
        ok: snap.phase !== 'idle',
        phase: snap.phase,
        round: snap.round?.roundNumber ?? null,
      },
      node: process.version,
      memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    };
  }
}