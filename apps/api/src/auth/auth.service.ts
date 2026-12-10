import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hashSync } from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';
import { users } from '../database/schema';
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

    // One active sign-in per account: this replaces any older one, which signs that device out
    const sid = randomUUID();
    await this.db.update(users).set({ sessionId: sid }).where(eq(users.id, user.id));

    const payload: JwtPayload = { sub: user.id, role: user.role, sid };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: { id: user.id, username: user.username, role: user.role },
    };
  }

  // Ends the current sign-in on the server, so the token stops working everywhere
  async logout(userId: string) {
    await this.db.update(users).set({ sessionId: null }).where(eq(users.id, userId));
    return { ok: true };
  }
}