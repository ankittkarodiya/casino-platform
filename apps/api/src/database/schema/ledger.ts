import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { ledgerTxTypeEnum } from './enums';
import { users } from './users';
import { wallets } from './wallets';

// One business event, e.g. "admin gave player 500 chips"
export const ledgerTransactions = pgTable(
  'ledger_transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: ledgerTxTypeEnum('type').notNull(),
    // Same key twice = duplicate request, rejected by the database
    idempotencyKey: text('idempotency_key').unique(),
    createdBy: uuid('created_by').references(() => users.id),
    metadata: jsonb('metadata').notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    // Reports ask "all bets and wins since date X", so this index matters
    index('ledger_tx_type_created_idx').on(t.type, t.createdAt),
  ],
);

// The passbook lines. Append-only: never update or delete these.
export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: bigint('id', { mode: 'bigint' }).primaryKey().generatedAlwaysAsIdentity(),
    transactionId: uuid('transaction_id')
      .notNull()
      .references(() => ledgerTransactions.id),
    walletId: uuid('wallet_id')
      .notNull()
      .references(() => wallets.id),
    // Negative = chips leave the wallet, positive = chips arrive
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    // Wallet balance right after this line (the passbook's running total)
    balanceAfter: bigint('balance_after', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check('ledger_entries_amount_non_zero', sql`${t.amount} <> 0`),
    index('ledger_entries_tx_idx').on(t.transactionId),
    index('ledger_entries_wallet_created_idx').on(t.walletId, t.createdAt),
  ],
);