import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';

type TxRow = {
  id: string;
  type: string;
  game: string | null;
  amount: string;
  from: string;
  to: string;
  createdAt: string;
};

type GroupRow = {
  id: string;
  username: string;
  status: string;
  count: number;
  lastAt: string | null;
};

type AuditRow = {
  id: string;
  action: string;
  actor: string;
  target: string | null;
  amount: string | null;
  ip: string | null;
  createdAt: string;
};

type ActivityRow = {
  id: string;
  type: string;
  game: string | null;
  amount: string;
  balanceAfter: string;
  createdAt: string;
};

type StatsRow = { games: number; wins: number; refunds: number; net: string };

@Injectable()
export class FeedService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // Every movement of chips: who sent how much to whom.
  // Each ledger transaction has exactly two entries: one negative (sender) and one positive (receiver).
  // Every transaction belongs to exactly one admin:
  //   credits minted TO an admin, give/reclaim between an admin and their player, or a player's game activity.
  async transactions(opts: {
    adminId: string | null; // null = everything (superadmin); set = that admin's group
    types: string[];
    limit: number;
    offset: number;
  }) {
    const res = await this.db.execute<TxRow>(sql`
      select
        t.id,
        t.type::text as type,
        t.metadata->>'game' as game,
        ce.amount::text as amount,
        coalesce(fu.username, 'Reserve Bank') as "from",
        coalesce(tu.username, 'Reserve Bank') as "to",
        t.created_at as "createdAt"
      from ledger_transactions t
      join ledger_entries de on de.transaction_id = t.id and de.amount < 0
      join ledger_entries ce on ce.transaction_id = t.id and ce.amount > 0
      join wallets dw on dw.id = de.wallet_id
      join wallets cw on cw.id = ce.wallet_id
      left join users fu on fu.id = dw.user_id
      left join users tu on tu.id = cw.user_id
      where t.type::text in ${opts.types}
        and (
          ${opts.adminId}::uuid is null
          or (
            case
              when tu.role = 'admin' then tu.id
              when fu.role = 'admin' then fu.id
              else coalesce(fu.parent_id, tu.parent_id)
            end
          ) = ${opts.adminId}::uuid
        )
      order by t.created_at desc, t.id desc
      limit ${opts.limit + 1} offset ${opts.offset}
    `);
    return { rows: res.rows.slice(0, opts.limit), hasMore: res.rows.length > opts.limit };
  }

  // One row per admin: how many transactions belong to them and when the last one happened
  async groups() {
    const res = await this.db.execute<GroupRow>(sql`
      with owned as (
        select
          t.id,
          t.created_at,
          case
            when tu.role = 'admin' then tu.id
            when fu.role = 'admin' then fu.id
            else coalesce(fu.parent_id, tu.parent_id)
          end as owner_admin
        from ledger_transactions t
        join ledger_entries de on de.transaction_id = t.id and de.amount < 0
        join ledger_entries ce on ce.transaction_id = t.id and ce.amount > 0
        join wallets dw on dw.id = de.wallet_id
        join wallets cw on cw.id = ce.wallet_id
        left join users fu on fu.id = dw.user_id
        left join users tu on tu.id = cw.user_id
        where t.type::text in ('mint', 'transfer', 'bet', 'win', 'refund')
      )
      select
        a.id,
        a.username,
        a.status::text as status,
        count(o.id)::int as count,
        max(o.created_at) as "lastAt"
      from users a
      left join owned o on o.owner_admin = a.id
      where a.role = 'admin'
      group by a.id
      order by max(o.created_at) desc nulls last, a.username
    `);
    return res.rows;
  }

  async audit(limit: number, offset: number) {
    const res = await this.db.execute<AuditRow>(sql`
      select
        a.id,
        a.action,
        coalesce(actor.username, 'system') as actor,
        coalesce(tu.username, twu.username, a.target_type) as target,
        a.metadata->>'amount' as amount,
        a.ip,
        a.created_at as "createdAt"
      from audit_logs a
      left join users actor on actor.id = a.actor_id
      left join users tu on a.target_type = 'user' and tu.id::text = a.target_id
      left join wallets tw on a.target_type = 'wallet' and tw.id::text = a.target_id
      left join users twu on twu.id = tw.user_id
      order by a.created_at desc, a.id desc
      limit ${limit + 1} offset ${offset}
    `);
    return { rows: res.rows.slice(0, limit), hasMore: res.rows.length > limit };
  }

  // A player's own wallet history, newest first
  async myActivity(userId: string, limit: number, offset: number) {
    const res = await this.db.execute<ActivityRow>(sql`
      select
        e.id::text as id,
        t.type::text as type,
        t.metadata->>'game' as game,
        e.amount::text as amount,
        e.balance_after::text as "balanceAfter",
        t.created_at as "createdAt"
      from ledger_entries e
      join ledger_transactions t on t.id = e.transaction_id
      join wallets w on w.id = e.wallet_id
      where w.user_id = ${userId}::uuid
      order by e.id desc
      limit ${limit + 1} offset ${offset}
    `);
    return { rows: res.rows.slice(0, limit), hasMore: res.rows.length > limit };
  }

  async myStats(userId: string) {
    const res = await this.db.execute<StatsRow>(sql`
      select
        (count(*) filter (where t.type = 'bet'))::int as games,
        (count(*) filter (where t.type = 'win'))::int as wins,
        (count(*) filter (where t.type = 'refund'))::int as refunds,
        coalesce(sum(e.amount), 0)::text as net
      from ledger_entries e
      join ledger_transactions t on t.id = e.transaction_id
      join wallets w on w.id = e.wallet_id
      where w.user_id = ${userId}::uuid and t.type in ('bet', 'win', 'refund')
    `);
    const r = res.rows[0];
    return {
      games: r.games,
      wins: r.wins,
      losses: Math.max(0, r.games - r.wins - r.refunds),
      net: r.net, // the player's total result across all games
    };
  }
}