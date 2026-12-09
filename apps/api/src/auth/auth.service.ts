import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash, hashSync } from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { auditLogs, users } from '../database/schema';
import type { JwtPayload } from './auth.types';

// Compared against when the username doesn't exist, so response time
// doesn't reveal which usernames are real
const DUMMY_HASH = hashSync('dummy-password-for-timing', 12);

// "public" = players and admins. "superadmin" = the owner's own sign-in.
export type LoginPortal = 'public' | 'superadmin';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Database,
    private readonly jwt: JwtService,
  ) {}

  async login(username: string, password: string, portal: LoginPortal) {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.username, username.toLowerCase()))
      .limit(1);

    const passwordOk = await compare(password, user?.passwordHash ?? DUMMY_HASH);

    // A superadmin password only works on the superadmin sign-in, and nobody else's works there.
    // Every failure looks the same, so the answer never reveals which part was wrong.
    const portalOk =
      !!user && (portal === 'superadmin' ? user.role === 'superadmin' : user.role !== 'superadmin');

    if (!user || !passwordOk || !portalOk || user.status !== 'active') {
      throw new UnauthorizedException('Invalid credentials');
    }

    return {
      accessToken: await this.tokenFor(user.id, user.role),
      user: { id: user.id, username: user.username, role: user.role },
    };
  }

  async changePassword(userId: string, current: string, next: string, ip?: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) throw new UnauthorizedException();

    // 400, not 401: a 401 makes the browser think the session expired and logs the user out
    if (!(await compare(current, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (current === next) {
      throw new BadRequestException('Choose a password different from the current one');
    }

    const passwordHash = await hash(next, 12);
    await this.db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await tx.insert(auditLogs).values({
        actorId: userId,
        action: 'user.password_change',
        targetType: 'user',
        targetId: userId,
        ip,
      });
    });

    // A fresh token, so this browser stays signed in
    return { ok: true, accessToken: await this.tokenFor(user.id, user.role) };
  }

  private tokenFor(userId: string, role: JwtPayload['role']) {
    const payload: JwtPayload = { sub: userId, role };
    return this.jwt.signAsync(payload);
  }
}