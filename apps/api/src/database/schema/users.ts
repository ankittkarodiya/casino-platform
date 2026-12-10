import { sql } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { roleEnum, userStatusEnum } from './enums';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: text('username').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: roleEnum('role').notNull(),
    status: userStatusEnum('status').notNull().default('active'),

    sessionId: uuid('session_id'),

    // Who created this user: player -> admin, admin -> superadmin, superadmin -> null
    parentId: uuid('parent_id').references((): AnyPgColumn => users.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('users_parent_id_idx').on(t.parentId),
    index('users_role_idx').on(t.role),
    // "Alice" and "alice" can never both exist, even if something bypasses the app
    uniqueIndex('users_username_lower_uniq').on(sql`lower(${t.username})`),
  ],
);