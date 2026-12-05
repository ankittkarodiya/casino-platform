import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { eq, inArray } from 'drizzle-orm';
import type { Database } from '../database/database.types';
import {
  ledgerEntries,
  ledgerTransactions,
  wallets,
} from '../database/schema';

// The transaction object Drizzle hands you inside db.transaction(...)
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface TransferInput {
  type: 'bet' | 'win' | 'transfer' | 'mint' | 'refund' | 'adjustment';
  fromWalletId: string;
  toWalletId: string;
  amount: bigint;
  createdBy: string;
  metadata?: Record<string, unknown>;
}

// Moves chips between two wallets INSIDE a transaction the caller already opened.
// Locks both wallets in id order (no deadlocks) and writes the two passbook lines.
export async function postTransfer(tx: Tx, input: TransferInput) {
  if (input.amount <= 0n) throw new Error('Transfer amount must be positive');
  if (input.fromWalletId === input.toWalletId) {
    throw new Error('Cannot transfer to the same wallet');
  }

  const [created] = await tx
    .insert(ledgerTransactions)
    .values({
      type: input.type,
      createdBy: input.createdBy,
      metadata: input.metadata ?? {},
    })
    .returning({ id: ledgerTransactions.id });

  const locked = await tx
    .select({
      id: wallets.id,
      balance: wallets.balance,
      isSystem: wallets.isSystem,
    })
    .from(wallets)
    .where(inArray(wallets.id, [input.fromWalletId, input.toWalletId]))
    .orderBy(wallets.id)
    .for('update');

  const from = locked.find((w) => w.id === input.fromWalletId);
  const to = locked.find((w) => w.id === input.toWalletId);
  if (!from || !to) throw new NotFoundException('Wallet not found');

  if (!from.isSystem && from.balance < input.amount) {
    throw new UnprocessableEntityException('Insufficient balance');
  }

  const fromAfter = from.balance - input.amount;
  const toAfter = to.balance + input.amount;
  const now = new Date();

  await tx
    .update(wallets)
    .set({ balance: fromAfter, updatedAt: now })
    .where(eq(wallets.id, from.id));
  await tx
    .update(wallets)
    .set({ balance: toAfter, updatedAt: now })
    .where(eq(wallets.id, to.id));

  await tx.insert(ledgerEntries).values([
    {
      transactionId: created.id,
      walletId: from.id,
      amount: -input.amount,
      balanceAfter: fromAfter,
    },
    {
      transactionId: created.id,
      walletId: to.id,
      amount: input.amount,
      balanceAfter: toAfter,
    },
  ]);

  return {
    transactionId: created.id,
    fromBalance: fromAfter,
    toBalance: toAfter,
  };
}