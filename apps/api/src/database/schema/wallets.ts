import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users';

export const wallets = pgTable(
  'wallets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // null only for the system (Reserve Bank) wallet
    userId: uuid('user_id')
      .references(() => users.id)
      .unique(),
    isSystem: boolean('is_system').notNull().default(false),
    balance: bigint('balance', { mode: 'bigint' })
      .notNull()
      .default(sql`0`),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Only the system wallet may go negative
    check('wallets_balance_non_negative', sql`${t.isSystem} OR ${t.balance} >= 0`),
    // System wallet has no owner; every other wallet must have one
    check(
      'wallets_owner_rule',
      sql`(${t.isSystem} AND ${t.userId} IS NULL) OR (NOT ${t.isSystem} AND ${t.userId} IS NOT NULL)`,
    ),
  ],
);