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
import { ledgerTransactions } from './ledger';
import { users } from './users';

// One elevator ride shared by every player
export const crashRounds = pgTable(
  'crash_rounds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // 1, 2, 3 ... numbered by the database
    roundNumber: bigint('round_number', { mode: 'number' })
      .notNull()
      .generatedAlwaysAsIdentity(),
    serverSeed: text('server_seed').notNull(),
    serverSeedHash: text('server_seed_hash').notNull(),
    // In hundredths: 250 means 2.50x. Secret until the round crashes.
    crashPoint: integer('crash_point').notNull(),
    // betting | running | crashed | voided
    status: text('status').notNull().default('betting'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    crashedAt: timestamp('crashed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('crash_rounds_number_uniq').on(t.roundNumber),
    index('crash_rounds_status_idx').on(t.status),
  ],
);

// One player's bet in one round
export const crashBets = pgTable(
  'crash_bets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roundId: uuid('round_id')
      .notNull()
      .references(() => crashRounds.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    bet: bigint('bet', { mode: 'bigint' }).notNull(),
    autoCashoutX100: integer('auto_cashout_x100'),
    // null until the player cashes out
    cashoutX100: integer('cashout_x100'),
    // null until settled; 0 means lost
    payout: bigint('payout', { mode: 'bigint' }),
    betTransactionId: uuid('bet_transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id),
    winTransactionId: uuid('win_transaction_id').references(
      () => ledgerTransactions.id,
    ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    settledAt: timestamp('settled_at', { withTimezone: true }),
  },
  (t) => [
    // One bet per player per round, enforced by the database
    uniqueIndex('crash_bets_round_user_uniq').on(t.roundId, t.userId),
    index('crash_bets_user_created_idx').on(t.userId, t.createdAt),
    check('crash_bets_bet_positive', sql`${t.bet} > 0`),
  ],
);