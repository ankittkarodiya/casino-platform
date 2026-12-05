import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { hash } from 'bcryptjs';
import { Pool } from 'pg';
import { users, wallets } from './schema';

async function main() {
  const url = process.env.DATABASE_URL;
  const username = process.env.SEED_SUPERADMIN_USERNAME?.toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;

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

    const [systemWallet] = await tx
      .select()
      .from(wallets)
      .where(eq(wallets.isSystem, true))
      .limit(1);

    if (systemWallet) {
      console.log('System wallet already exists, skipping');
    } else {
      await tx.insert(wallets).values({ isSystem: true });
      console.log('Created system wallet');
    }
  });

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});