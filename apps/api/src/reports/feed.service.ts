import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';

type CountRow = { total: number };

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

type MyRoundRow = {
  id: string;
  game: string;
  bet: string;
  payout: string;
  createdAt: string;
  summary: string | null;
};

type StatsRow = { games: number; wins: number; losses: number; pushes: number; net: string };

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
    // The same FROM and WHERE are used for the rows and for the total
    const base = sql`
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
    `;

    const [rows, count] = await Promise.all([
      this.db.execute<TxRow>(sql`
        select
          t.id,
          t.type::text as type,
          t.metadata->>'game' as game,
          ce.amount::text as amount,
          coalesce(fu.username, 'Reserve Bank') as "from",
          coalesce(tu.username, 'Reserve Bank') as "to",
          t.created_at as "createdAt"
        ${base}
        order by t.created_at desc, t.id desc
        limit ${opts.limit} offset ${opts.offset}
      `),
      this.db.execute<CountRow>(sql`select count(*)::int as total ${base}`),
    ]);
    return { rows: rows.rows, total: count.rows[0].total };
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
    const [rows, count] = await Promise.all([
      this.db.execute<AuditRow>(sql`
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
        limit ${limit} offset ${offset}
      `),
      this.db.execute<CountRow>(sql`select count(*)::int as total from audit_logs`),
    ]);
    return { rows: rows.rows, total: count.rows[0].total };
  }

  // A player's wallet statement: every change to their chip balance, newest first.
  // A winning bet shows as two lines here: the stake leaving and the payout arriving.
  async myActivity(userId: string, limit: number, offset: number) {
    const [rows, count] = await Promise.all([
      this.db.execute<ActivityRow>(sql`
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
        limit ${limit} offset ${offset}
      `),
      this.db.execute<CountRow>(sql`
        select count(*)::int as total
        from ledger_entries e
        join wallets w on w.id = e.wallet_id
        where w.user_id = ${userId}::uuid
      `),
    ]);
    return { rows: rows.rows, total: count.rows[0].total };
  }

  // Every game a player has finished, one row per game, across all games.
  // Crash rounds that were voided (server restarted, stake refunded) are not games, so they are left out.
  private rounds(userId: string) {
    return sql`
      select
        r.id::text as id,
        r.game as game,
        r.bet as bet,
        r.payout as payout,
        r.created_at as created_at,
        coalesce(r.result->>'summary', to_char((r.result->>'roll')::numeric / 100, 'FM990.00')) as summary
      from game_rounds r
      where r.user_id = ${userId}::uuid
      union all
      select
        b.id::text,
        'crash',
        b.bet,
        coalesce(b.payout, 0),
        b.created_at,
        case
          when b.cashout_x100 is null then 'Crashed'
          else 'Cashed out at ' || to_char(b.cashout_x100 / 100.0, 'FM990.00') || '×'
        end
      from crash_bets b
      join crash_rounds cr on cr.id = b.round_id
      where b.user_id = ${userId}::uuid and b.settled_at is not null and cr.status <> 'voided'
    `;
  }

  async myRounds(userId: string, limit: number, offset: number) {
    const [rows, count] = await Promise.all([
      this.db.execute<MyRoundRow>(sql`
        select id, game, bet::text as bet, payout::text as payout, created_at as "createdAt", summary
        from (${this.rounds(userId)}) t
        order by created_at desc, id desc
        limit ${limit} offset ${offset}
      `),
      this.db.execute<CountRow>(sql`select count(*)::int as total from (${this.rounds(userId)}) t`),
    ]);
    return { rows: rows.rows, total: count.rows[0].total };
  }

  // Same source as myRounds, so these totals always match the History page
  async myStats(userId: string) {
    const res = await this.db.execute<StatsRow>(sql`
      select
        count(*)::int as games,
        (count(*) filter (where payout > bet))::int as wins,
        (count(*) filter (where payout < bet))::int as losses,
        (count(*) filter (where payout = bet))::int as pushes,
        coalesce(sum(payout - bet), 0)::text as net
      from (${this.rounds(userId)}) t
    `);
    return res.rows[0];
  }
}