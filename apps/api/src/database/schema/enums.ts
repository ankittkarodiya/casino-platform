import { pgEnum } from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['superadmin', 'admin', 'player']);

export const userStatusEnum = pgEnum('user_status', ['active', 'suspended']);

export const ledgerTxTypeEnum = pgEnum('ledger_tx_type', [
  'mint',
  'transfer',
  'bet',
  'win',
  'refund',
  'adjustment',
]);