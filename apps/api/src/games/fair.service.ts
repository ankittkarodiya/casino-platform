import { Inject, Injectable, InternalServerErrorException } from '@nestjs/common';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { fairSeeds } from '../database/schema';
import type { Tx } from '../ledger/ledger-core';
import {
  hashServerSeed,
  hmacHex,
  newClientSeed,
  newServerSeed,
  rollFromHmac,
} from './fair';

@Injectable()
export class FairService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // Runs inside a transaction: returns the player's active seed row, locked,
  // creating the first one if needed. The lock makes bets per player take turns.
  async lockActiveSeed(tx: Tx, userId: string) {
    const selectActive = () =>
      tx
        .select()
        .from(fairSeeds)
        .where(and(eq(fairSeeds.userId, userId), isNull(fairSeeds.revealedAt)))
        .limit(1)
        .for('update');

    let [seed] = await selectActive();

    if (!seed) {
      const serverSeed = newServerSeed();
      await tx
        .insert(fairSeeds)
        .values({
          userId,
          serverSeed,
          serverSeedHash: hashServerSeed(serverSeed),
          clientSeed: newClientSeed(),
        })
        .onConflictDoNothing();
      [seed] = await selectActive();
    }

    if (!seed) throw new InternalServerErrorException('Could not load seed');
    return seed;
  }

  // Public view: the fingerprint, never the secret
  async getActive(userId: string) {
    const seed = await this.db.transaction((tx) =>
      this.lockActiveSeed(tx, userId),
    );
    return {
      serverSeedHash: seed.serverSeedHash,
      clientSeed: seed.clientSeed,
      nonce: seed.nonce,
    };
  }

  // Reveal the old secret and start a fresh pair
  async rotate(userId: string, clientSeed?: string) {
    return this.db.transaction(async (tx) => {
      const old = await this.lockActiveSeed(tx, userId);

      await tx
        .update(fairSeeds)
        .set({ revealedAt: new Date() })
        .where(eq(fairSeeds.id, old.id));

      const serverSeed = newServerSeed();
      const [fresh] = await tx
        .insert(fairSeeds)
        .values({
          userId,
          serverSeed,
          serverSeedHash: hashServerSeed(serverSeed),
          clientSeed: clientSeed ?? newClientSeed(),
        })
        .returning();

      return {
        revealed: {
          serverSeed: old.serverSeed,
          serverSeedHash: old.serverSeedHash,
          clientSeed: old.clientSeed,
          betsPlayed: old.nonce,
        },
        active: {
          serverSeedHash: fresh.serverSeedHash,
          clientSeed: fresh.clientSeed,
          nonce: fresh.nonce,
        },
      };
    });
  }

  async revealed(userId: string) {
    const rows = await this.db
      .select({
        id: fairSeeds.id,
        serverSeed: fairSeeds.serverSeed,
        serverSeedHash: fairSeeds.serverSeedHash,
        clientSeed: fairSeeds.clientSeed,
        betsPlayed: fairSeeds.nonce,
        revealedAt: fairSeeds.revealedAt,
      })
      .from(fairSeeds)
      .where(and(eq(fairSeeds.userId, userId), isNotNull(fairSeeds.revealedAt)))
      .orderBy(desc(fairSeeds.revealedAt))
      .limit(50);
    return rows;
  }

  // Pure calculator: no database, no secrets of ours involved
  verify(input: { serverSeed: string; clientSeed: string; nonce: number }) {
    const hmac = hmacHex(input.serverSeed, input.clientSeed, input.nonce);
    const roll = rollFromHmac(hmac);
    return {
      serverSeedHash: hashServerSeed(input.serverSeed),
      hmac,
      roll: (roll / 100).toFixed(2),
      coinflip: roll < 5000 ? 'heads' : 'tails',
    };
  }
}