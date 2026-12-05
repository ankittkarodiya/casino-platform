import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { ledgerTransactions } from './ledger';
import { users } from './users';

// A player's seed pair. The secret server seed stays hidden until the pair is rotated.
export const fairSeeds = pgTable(
  'fair_seeds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    serverSeed: text('server_seed').notNull(),
    serverSeedHash: text('server_seed_hash').notNull(),
    clientSeed: text('client_seed').notNull(),
    // How many bets have used this seed pair so far
    nonce: integer('nonce').notNull().default(0),
    // null = active, set = revealed (retired)
    revealedAt: timestamp('revealed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // At most one active seed pair per player
    uniqueIndex('fair_seeds_one_active_per_user')
      .on(t.userId)
      .where(sql`${t.revealedAt} IS NULL`),
  ],
);

export const gameRounds = pgTable(
  'game_rounds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    game: text('game').notNull(), // 'coinflip' | 'dice'
    seedId: uuid('seed_id')
      .notNull()
      .references(() => fairSeeds.id),
    nonce: integer('nonce').notNull(),
    bet: bigint('bet', { mode: 'bigint' }).notNull(),
    payout: bigint('payout', { mode: 'bigint' }).notNull(),
    params: jsonb('params').notNull(),
    result: jsonb('result').notNull(),
    idempotencyKey: text('idempotency_key').unique(),
    betTransactionId: uuid('bet_transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id),
    winTransactionId: uuid('win_transaction_id').references(
      () => ledgerTransactions.id,
    ),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('game_rounds_seed_nonce_uniq').on(t.seedId, t.nonce),
    index('game_rounds_user_created_idx').on(t.userId, t.createdAt),
    check('game_rounds_bet_positive', sql`${t.bet} > 0`),
    check('game_rounds_payout_non_negative', sql`${t.payout} >= 0`),
  ],
);