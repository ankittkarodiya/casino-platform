import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { auditLogs, users, wallets } from '../database/schema';

type NewUserRole = 'admin' | 'player';

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === '23505' || e?.cause?.code === '23505';
}

@Injectable()
export class UsersService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async createUser(
    actor: AuthUser,
    input: { username: string; password: string },
    role: NewUserRole,
    ip?: string,
  ) {
    const username = input.username.toLowerCase();
    const passwordHash = await hash(input.password, 12);

    try {
      return await this.db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({ username, passwordHash, role, parentId: actor.id })
          .returning({
            id: users.id,
            username: users.username,
            role: users.role,
            status: users.status,
            createdAt: users.createdAt,
          });

        // Every user gets a wallet, created in the same transaction
        await tx.insert(wallets).values({ userId: user.id });

        await tx.insert(auditLogs).values({
          actorId: actor.id,
          action: `${role}.create`,
          targetType: 'user',
          targetId: user.id,
          ip,
        });

        return user;
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('Username already taken');
      }
      throw err;
    }
  }

  async list(actor: AuthUser) {
    // Superadmin sees every admin and player; an admin sees only their own players
    const scope =
      actor.role === 'superadmin'
        ? inArray(users.role, ['admin', 'player'])
        : and(eq(users.parentId, actor.id), eq(users.role, 'player'));

    const rows = await this.db
      .select({
        id: users.id,
        username: users.username,
        role: users.role,
        status: users.status,
        parentId: users.parentId,
        createdAt: users.createdAt,
        balance: wallets.balance,
      })
      .from(users)
      .leftJoin(wallets, eq(wallets.userId, users.id))
      .where(scope)
      .orderBy(desc(users.createdAt));

    // bigint can't be sent as JSON, so balances go out as strings
    return rows.map((r) => ({ ...r, balance: (r.balance ?? 0n).toString() }));
  }

  async setStatus(
    actor: AuthUser,
    targetId: string,
    status: 'active' | 'suspended',
    ip?: string,
  ) {
    const [target] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);

    const allowed =
      !!target &&
      (actor.role === 'superadmin'
        ? target.role !== 'superadmin'
        : target.role === 'player' && target.parentId === actor.id);

    // Out of scope looks exactly like "doesn't exist" so nothing leaks
    if (!allowed) throw new NotFoundException('User not found');

    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ status, updatedAt: new Date() })
        .where(eq(users.id, targetId));

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: status === 'suspended' ? 'user.suspend' : 'user.activate',
        targetType: 'user',
        targetId,
        ip,
      });
    });

    return { id: targetId, status };
  }

  // Someone forgot their password: the person above them sets a new one, no old password needed.
  // A superadmin can reset admins. An admin can reset their own players. Nobody else.
  async resetPassword(actor: AuthUser, targetId: string, newPassword: string, ip?: string) {
    const [target] = await this.db
      .select()
      .from(users)
      .where(eq(users.id, targetId))
      .limit(1);

    const allowed =
      !!target &&
      (actor.role === 'superadmin'
        ? target.role === 'admin'
        : target.role === 'player' && target.parentId === actor.id);

    // Out of scope looks exactly like "doesn't exist" so nothing leaks
    if (!allowed) throw new NotFoundException('User not found');

    const passwordHash = await hash(newPassword, 12);
    await this.db.transaction(async (tx) => {
      // Clearing the session signs them out everywhere, so only the new password works
      await tx
        .update(users)
        .set({ passwordHash, sessionId: null, updatedAt: new Date() })
        .where(eq(users.id, targetId));

      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: 'user.password_reset',
        targetType: 'user',
        targetId,
        ip,
      });
    });

    return { ok: true };
  }
}