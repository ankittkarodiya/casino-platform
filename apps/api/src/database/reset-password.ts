// Emergency password reset, run on the server by whoever owns it.
//   read -s "NEW_PASSWORD?New password: "; echo; export NEW_PASSWORD
//   TARGET_USER=superadmin1234 pnpm --filter api exec tsx src/database/reset-password.ts
import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';
import { users } from './schema';

async function main() {
  const url = process.env.DATABASE_URL;
  const username = process.env.TARGET_USER?.toLowerCase();
  const password = process.env.NEW_PASSWORD;

  if (!url || !username || !password) {
    throw new Error('Set DATABASE_URL (in apps/api/.env), TARGET_USER and NEW_PASSWORD');
  }
  if (password.length < 8 || password.length > 72) {
    throw new Error('NEW_PASSWORD must be 8 to 72 characters');
  }

  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);

  const passwordHash = await hash(password, 12);
  const updated = await db
    .update(users)
    .set({ passwordHash, sessionId: null, updatedAt: new Date() })
    .where(eq(users.username, username))
    .returning({ id: users.id });

  await pool.end();

  if (updated.length === 0) throw new Error(`No user named "${username}"`);
  console.log(`Password reset for "${username}". They are signed out everywhere.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});