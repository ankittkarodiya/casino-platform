import 'dotenv/config';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';
import { users, wallets } from './schema';

async function main() {
  const url = process.env.DATABASE_URL;
  const username = process.env.SEED_SUPERADMIN_USERNAME?.toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  const shards = Math.max(1, Number(process.env.HOUSE_SHARDS ?? 8));

  if (!url || !username || !password) {
    throw new Error(
      'DATABASE_URL, SEED_SUPERADMIN_USERNAME and SEED_SUPERADMIN_PASSWORD must be set in apps/api/.env',
    );
  }
  if (password.length < 8) {
    throw new Error('SEED_SUPERADMIN_PASSWORD must be at least 8 characters');
  }

  const passwordHash = await hash(password, 12);
  const pool = new Pool({ connectionString: url });
  const db = drizzle(pool);

  await db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);

    if (existingUser) {
      console.log(`Superadmin "${username}" already exists, skipping`);
    } else {
      await tx
        .insert(users)
        .values({ username, passwordHash, role: 'superadmin' });
      console.log(`Created superadmin "${username}"`);
    }

    // The house (Reserve Bank) is split into several wallets so bets don't all queue at one row
    const [{ count }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(wallets)
      .where(eq(wallets.isSystem, true));

    const missing = shards - count;
    if (missing > 0) {
      await tx.insert(wallets).values(Array.from({ length: missing }, () => ({ isSystem: true })));
      console.log(`Created ${missing} house wallet(s), ${shards} in total`);
    } else {
      console.log(`House wallets: ${count} (already enough)`);
    }
  });

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});