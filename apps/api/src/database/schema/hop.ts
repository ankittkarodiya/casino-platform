import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { fairSeeds } from './fair';
import { ledgerTransactions } from './ledger';
import { users } from './users';

// A Road Hop game that is in progress (or just finished).
// When it ends, one summary row is also written to game_rounds, so history and stats just work.
export const hopGames = pgTable(
  'hop_games',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    seedId: uuid('seed_id')
      .notNull()
      .references(() => fairSeeds.id),
    nonce: integer('nonce').notNull(),
    difficulty: text('difficulty').notNull(), // easy | medium | hard
    bet: bigint('bet', { mode: 'bigint' }).notNull(),
    steps: integer('steps').notNull().default(0), // safe hops so far
    status: text('status').notNull().default('active'), // active | cashed | busted
    payout: bigint('payout', { mode: 'bigint' }),
    betTransactionId: uuid('bet_transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id),
    winTransactionId: uuid('win_transaction_id').references(() => ledgerTransactions.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (t) => [
    // One game in progress per player, enforced by the database
    uniqueIndex('hop_one_active_per_user').on(t.userId).where(sql`${t.status} = 'active'`),
    index('hop_user_created_idx').on(t.userId, t.createdAt),
    check('hop_bet_positive', sql`${t.bet} > 0`),
  ],
);