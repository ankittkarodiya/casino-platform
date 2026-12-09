import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import {
  auditLogs,
  ledgerEntries,
  ledgerTransactions,
  users,
  wallets,
} from '../database/schema';

interface MoveInput {
  type: 'mint' | 'transfer';
  action: string; // e.g. 'wallet.mint', 'wallet.give', 'wallet.reclaim'
  actor: AuthUser;
  fromWalletId: string;
  fromUserId: string | null; // null = the system (Reserve Bank) wallet
  toWalletId: string;
  toUserId: string;
  amount: bigint;
  idempotencyKey?: string;
  ip?: string;
}

import { HouseService } from '../house/house.service';

@Injectable()
export class LedgerService {
  // constructor(@Inject(DRIZZLE) private readonly db: Database) {}
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly house: HouseService,
  ) {}

  // ---------- Public operations ----------

  async mint(
    actor: AuthUser,
    input: { adminId: string; amount: number },
    idempotencyKey?: string,
    ip?: string,
  ) {
    const admin = await this.findUser(input.adminId);
    if (!admin || admin.role !== 'admin') {
      throw new NotFoundException('Admin not found');
    }
    if (admin.status !== 'active') {
      throw new UnprocessableEntityException('Admin is suspended');
    }

    // const system = await this.systemWallet();
    const system = { id: this.house.primary() }; // minting always comes from the first house wallet
    const adminWallet = await this.walletOf(admin.id);

    return this.moveFunds({
      type: 'mint',
      action: 'wallet.mint',
      actor,
      fromWalletId: system.id,
      fromUserId: null,
      toWalletId: adminWallet.id,
      toUserId: admin.id,
      amount: BigInt(input.amount),
      idempotencyKey,
      ip,
    });
  }

  async give(
    actor: AuthUser,
    input: { playerId: string; amount: number },
    idempotencyKey?: string,
    ip?: string,
  ) {
    const player = await this.findOwnPlayer(actor, input.playerId);
    if (player.status !== 'active') {
      throw new UnprocessableEntityException('Player is suspended');
    }

    const adminWallet = await this.walletOf(actor.id);
    const playerWallet = await this.walletOf(player.id);

    return this.moveFunds({
      type: 'transfer',
      action: 'wallet.give',
      actor,
      fromWalletId: adminWallet.id,
      fromUserId: actor.id,
      toWalletId: playerWallet.id,
      toUserId: player.id,
      amount: BigInt(input.amount),
      idempotencyKey,
      ip,
    });
  }

  async reclaim(
    actor: AuthUser,
    input: { playerId: string; amount: number },
    idempotencyKey?: string,
    ip?: string,
  ) {
    // Allowed even when the player is suspended, so an admin can always pull chips back
    const player = await this.findOwnPlayer(actor, input.playerId);

    const adminWallet = await this.walletOf(actor.id);
    const playerWallet = await this.walletOf(player.id);

    return this.moveFunds({
      type: 'transfer',
      action: 'wallet.reclaim',
      actor,
      fromWalletId: playerWallet.id,
      fromUserId: player.id,
      toWalletId: adminWallet.id,
      toUserId: actor.id,
      amount: BigInt(input.amount),
      idempotencyKey,
      ip,
    });
  }

  // async me(actor: AuthUser) {
  //   // The superadmin has no personal wallet, so they see the Reserve Bank
  //   const wallet =
  //     actor.role === 'superadmin'
  //       ? await this.systemWallet()
  //       : await this.walletOf(actor.id);

  //   return {
  //     balance: wallet.balance.toString(),
  //     entries: await this.recentEntries(wallet.id),
  //   };
  // }
  async me(actor: AuthUser) {
    if (actor.role === 'superadmin') {
      // The Reserve Bank is split across several house wallets, so show the total
      const [row] = await this.db
        .select({ total: sql<string>`coalesce(sum(${wallets.balance}), 0)::text` })
        .from(wallets)
        .where(eq(wallets.isSystem, true));
      return { balance: row.total, entries: [] };
    }

    const wallet = await this.walletOf(actor.id);
    return {
      balance: wallet.balance.toString(),
      entries: await this.recentEntries(wallet.id),
    };
  }

  async history(actor: AuthUser, targetId: string) {
    const target = await this.findUser(targetId);

    const allowed =
      !!target &&
      (actor.role === 'superadmin'
        ? target.role !== 'superadmin'
        : target.role === 'player' && target.parentId === actor.id);

    // Out of scope looks exactly like "doesn't exist"
    if (!allowed) throw new NotFoundException('User not found');

    const wallet = await this.walletOf(target.id);
    return {
      userId: target.id,
      username: target.username,
      balance: wallet.balance.toString(),
      entries: await this.recentEntries(wallet.id),
    };
  }

  // Proof that no chips were created or lost
  async integrity() {
    const result = await this.db.execute<{
      wallets_sum: string;
      entries_sum: string;
      mismatched_wallets: string;
    }>(sql`
      select
        (select coalesce(sum(balance), 0) from wallets)::text as wallets_sum,
        (select coalesce(sum(amount), 0) from ledger_entries)::text as entries_sum,
        (
          select count(*) from wallets w
          where w.balance <> coalesce(
            (select sum(e.amount) from ledger_entries e where e.wallet_id = w.id), 0
          )
        )::text as mismatched_wallets
    `);

    const row = result.rows[0];
    return {
      ok:
        row.wallets_sum === '0' &&
        row.entries_sum === '0' &&
        row.mismatched_wallets === '0',
      sumOfAllWalletBalances: row.wallets_sum,
      sumOfAllLedgerEntries: row.entries_sum,
      walletsWhereBalanceDiffersFromEntries: Number(row.mismatched_wallets),
    };
  }

  // ---------- The core: move chips safely ----------

  private async moveFunds(input: MoveInput) {
    if (input.idempotencyKey && input.idempotencyKey.length > 100) {
      throw new BadRequestException('Idempotency-Key is too long (max 100)');
    }

    // Scoped to the actor so one user's key can never collide with another's
    const key = input.idempotencyKey
      ? `${input.actor.id}:${input.idempotencyKey}`
      : null;

    const meta = {
      action: input.action,
      amount: input.amount.toString(),
      fromUserId: input.fromUserId,
      toUserId: input.toUserId,
    };

    return this.db.transaction(async (tx) => {
      // 1. Claim the idempotency key. If it's already taken, this inserts nothing.
      const [created] = await tx
        .insert(ledgerTransactions)
        .values({
          type: input.type,
          idempotencyKey: key,
          createdBy: input.actor.id,
          metadata: meta,
        })
        .onConflictDoNothing({ target: ledgerTransactions.idempotencyKey })
        .returning({ id: ledgerTransactions.id });

      if (!created) {
        // Duplicate request: return the original result instead of moving chips again
        const [existing] = await tx
          .select()
          .from(ledgerTransactions)
          .where(eq(ledgerTransactions.idempotencyKey, key as string))
          .limit(1);
        if (!existing) throw new ConflictException('Duplicate request');

        const m = existing.metadata as Record<string, unknown>;
        const same =
          m.action === meta.action &&
          m.amount === meta.amount &&
          m.fromUserId === meta.fromUserId &&
          m.toUserId === meta.toUserId;
        if (!same) {
          throw new ConflictException(
            'Idempotency-Key was already used for a different request',
          );
        }

        return {
          replayed: true,
          transactionId: existing.id,
          type: existing.type,
          amount: meta.amount,
        };
      }

      // 2. Lock both wallets, always in id order, so two requests can't deadlock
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

      // 3. Check funds (only the system wallet may go negative)
      if (!from.isSystem && from.balance < input.amount) {
        throw new UnprocessableEntityException('Insufficient balance');
      }

      // 4. Update both balances (safe: we hold the locks)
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

      // 5. Write the two passbook lines (they always sum to zero)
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

      // 6. Audit trail
      await tx.insert(auditLogs).values({
        actorId: input.actor.id,
        action: input.action,
        targetType: 'wallet',
        targetId: to.id,
        metadata: { transactionId: created.id, ...meta },
        ip: input.ip,
      });

      return {
        replayed: false,
        transactionId: created.id,
        type: input.type,
        amount: meta.amount,
        from: { userId: input.fromUserId, balance: fromAfter.toString() },
        to: { userId: input.toUserId, balance: toAfter.toString() },
      };
    });
  }

  // ---------- Helpers ----------

  private async findUser(id: string) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  }

  private async findOwnPlayer(actor: AuthUser, playerId: string) {
    const [player] = await this.db
      .select()
      .from(users)
      .where(
        and(
          eq(users.id, playerId),
          eq(users.role, 'player'),
          eq(users.parentId, actor.id),
        ),
      )
      .limit(1);

    // Someone else's player looks exactly like a player that doesn't exist
    if (!player) throw new NotFoundException('Player not found');
    return player;
  }

  private async walletOf(userId: string) {
    const [wallet] = await this.db
      .select({ id: wallets.id, balance: wallets.balance })
      .from(wallets)
      .where(eq(wallets.userId, userId))
      .limit(1);
    if (!wallet) throw new NotFoundException('Wallet not found');
    return wallet;
  }

  private async systemWallet() {
    const [wallet] = await this.db
      .select({ id: wallets.id, balance: wallets.balance })
      .from(wallets)
      .where(eq(wallets.isSystem, true))
      .limit(1);
    if (!wallet) {
      throw new InternalServerErrorException(
        'System wallet missing, run: pnpm --filter api db:seed',
      );
    }
    return wallet;
  }

  private async recentEntries(walletId: string, limit = 50) {
    const rows = await this.db
      .select({
        id: ledgerEntries.id,
        transactionId: ledgerEntries.transactionId,
        type: ledgerTransactions.type,
        amount: ledgerEntries.amount,
        balanceAfter: ledgerEntries.balanceAfter,
        createdAt: ledgerEntries.createdAt,
      })
      .from(ledgerEntries)
      .innerJoin(
        ledgerTransactions,
        eq(ledgerTransactions.id, ledgerEntries.transactionId),
      )
      .where(eq(ledgerEntries.walletId, walletId))
      .orderBy(desc(ledgerEntries.id))
      .limit(limit);

    // bigint can't be sent as JSON, so numbers go out as strings
    return rows.map((r) => ({
      ...r,
      id: r.id.toString(),
      amount: r.amount.toString(),
      balanceAfter: r.balanceAfter.toString(),
    }));
  }
}