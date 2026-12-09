import { Inject, Injectable, InternalServerErrorException, OnModuleInit } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { wallets } from '../database/schema';

// The house (Reserve Bank) is split into several wallets, like several cashier windows.
// Switches in apps/api/.env, used for experiments:
//   HOUSE_ACTIVE_SHARDS=1        only use the first N house wallets (1 = the old single wallet)
//   HOUSE_PICK=random            pick a house wallet per bet instead of per player
@Injectable()
export class HouseService implements OnModuleInit {
  private ids: string[] = [];
  private active: string[] = [];
  private randomPick = false;
  private loading: Promise<void> | null = null;

  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  onModuleInit() {
    return this.ready();
  }

  // Other services call this before using the wallets, so start-up order never matters
  ready(): Promise<void> {
    if (!this.loading) this.loading = this.reload();
    return this.loading;
  }

  async reload(): Promise<void> {
    const rows = await this.db
      .select({ id: wallets.id })
      .from(wallets)
      .where(eq(wallets.isSystem, true))
      .orderBy(wallets.createdAt, wallets.id);

    if (rows.length === 0) {
      throw new InternalServerErrorException('No house wallet found, run: pnpm --filter api db:seed');
    }
    this.ids = rows.map((r) => r.id);

    const n = Number(process.env.HOUSE_ACTIVE_SHARDS ?? 0);
    this.active = n > 0 ? this.ids.slice(0, n) : this.ids;
    this.randomPick = process.env.HOUSE_PICK === 'random';
  }

  // Used for minting
  primary(): string {
    return this.ids[0];
  }

  all(): string[] {
    return this.ids;
  }

  // Which house wallet handles this bet
  forUser(userId: string): string {
    if (this.active.length === 0) throw new InternalServerErrorException('House wallets are not loaded yet');
    if (this.randomPick) return this.active[Math.floor(Math.random() * this.active.length)];
    const n = parseInt(userId.replace(/-/g, '').slice(0, 8), 16);
    return this.active[n % this.active.length];
  }
}