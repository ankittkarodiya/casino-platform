import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { AuthUser } from '../auth/auth.types';
import { DRIZZLE } from '../database/database.constants';
import type { Database } from '../database/database.types';

type SummaryRow = {
  turnover: string;
  paidOut: string;
  houseProfit: string;
  houseEdgePct: string | null;
  bets: number;
  activePlayers: number;
};

type GameRow = {
  game: string;
  bets: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
  houseEdgePct: string | null;
};

type DayRow = {
  day: string;
  bets: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
};

type AdminRow = {
  id: string;
  username: string;
  status: string;
  createdAt: string;
  credits: string;
  players: number;
  activePlayers: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
};

type PlayerRow = {
  id: string;
  username: string;
  status: string;
  createdAt: string;
  balance: string;
  bets: number;
  turnover: string;
  houseProfit: string;
  lastBetAt: string | null;
};

type EconomyRow = {
  minted: string;
  circulation: string;
  reserveBank: string;
  admins: number;
  players: number;
};

@Injectable()
export class ReportsService {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  // Works out the date range and whose data the caller may see
  scope(actor: AuthUser, adminId: string | undefined, days: number | undefined) {
    const n = days ?? 30;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (n - 1));
    return {
      since,
      // An admin is always limited to their own players, whatever they ask for
      adminId: actor.role === 'admin' ? actor.id : (adminId ?? null),
    };
  }

  // Every bet, win and refund as seen from the house wallet, tied to the player (and their admin).
  // house_amount is positive when chips come in (bet) and negative when they go out (win, refund).
  private moves(since: Date, adminId: string | null) {
    return sql`
      select
        e.amount as house_amount,
        t.type::text as kind,
        t.metadata->>'game' as game,
        t.created_at as created_at,
        p.id as player_id,
        p.parent_id as admin_id
      from ledger_entries e
      join wallets hw on hw.id = e.wallet_id and hw.is_system
      join ledger_transactions t on t.id = e.transaction_id and t.type in ('bet', 'win', 'refund')
      join ledger_entries pe on pe.transaction_id = t.id and pe.wallet_id <> e.wallet_id
      join wallets pw on pw.id = pe.wallet_id
      join users p on p.id = pw.user_id
      where t.created_at >= ${since}
        and (${adminId}::uuid is null or p.parent_id = ${adminId}::uuid)
    `;
  }

  async summary(since: Date, adminId: string | null) {
    const res = await this.db.execute<SummaryRow>(sql`
      with moves as (${this.moves(since, adminId)})
      select
        coalesce(sum(case when kind in ('bet', 'refund') then house_amount else 0 end), 0)::text as turnover,
        coalesce(-sum(case when kind = 'win' then house_amount else 0 end), 0)::text as "paidOut",
        coalesce(sum(house_amount), 0)::text as "houseProfit",
        round(
          100.0 * sum(house_amount)
          / nullif(sum(case when kind in ('bet', 'refund') then house_amount else 0 end), 0),
          2
        )::text as "houseEdgePct",
        (count(*) filter (where kind = 'bet'))::int as bets,
        (count(distinct player_id) filter (where kind = 'bet'))::int as "activePlayers"
      from moves
    `);

    const players = await this.db.execute<{ total: number }>(sql`
      select count(*)::int as total
      from users
      where role = 'player' and (${adminId}::uuid is null or parent_id = ${adminId}::uuid)
    `);

    return { ...res.rows[0], totalPlayers: players.rows[0].total };
  }

  async byGame(since: Date, adminId: string | null) {
    const res = await this.db.execute<GameRow>(sql`
      with moves as (${this.moves(since, adminId)})
      select
        game,
        (count(*) filter (where kind = 'bet'))::int as bets,
        coalesce(sum(case when kind in ('bet', 'refund') then house_amount else 0 end), 0)::text as turnover,
        coalesce(-sum(case when kind = 'win' then house_amount else 0 end), 0)::text as "paidOut",
        coalesce(sum(house_amount), 0)::text as "houseProfit",
        round(
          100.0 * sum(house_amount)
          / nullif(sum(case when kind in ('bet', 'refund') then house_amount else 0 end), 0),
          2
        )::text as "houseEdgePct"
      from moves
      group by game
      order by sum(house_amount) desc
    `);
    return res.rows;
  }

  // One row per day, including days with no bets (shown as zero)
  async daily(since: Date, adminId: string | null) {
    const res = await this.db.execute<DayRow>(sql`
      with moves as (${this.moves(since, adminId)}),
      days as (
        select generate_series(
          date_trunc('day', ${since}::timestamptz),
          date_trunc('day', now()),
          interval '1 day'
        ) as day
      )
      select
        to_char(d.day, 'YYYY-MM-DD') as day,
        (count(m.kind) filter (where m.kind = 'bet'))::int as bets,
        coalesce(sum(case when m.kind in ('bet', 'refund') then m.house_amount else 0 end), 0)::text as turnover,
        coalesce(-sum(case when m.kind = 'win' then m.house_amount else 0 end), 0)::text as "paidOut",
        coalesce(sum(m.house_amount), 0)::text as "houseProfit"
      from days d
      left join moves m on date_trunc('day', m.created_at) = d.day
      group by d.day
      order by d.day
    `);
    return res.rows;
  }

  // Superadmin: one row per admin
  async admins(since: Date) {
    const res = await this.db.execute<AdminRow>(sql`
      with moves as (${this.moves(since, null)})
      select
        a.id,
        a.username,
        a.status::text as status,
        a.created_at as "createdAt",
        coalesce(w.balance, 0)::text as credits,
        (select count(*) from users pl where pl.parent_id = a.id and pl.role = 'player')::int as players,
        (count(distinct m.player_id) filter (where m.kind = 'bet'))::int as "activePlayers",
        coalesce(sum(case when m.kind in ('bet', 'refund') then m.house_amount else 0 end), 0)::text as turnover,
        coalesce(-sum(case when m.kind = 'win' then m.house_amount else 0 end), 0)::text as "paidOut",
        coalesce(sum(m.house_amount), 0)::text as "houseProfit"
      from users a
      left join wallets w on w.user_id = a.id
      left join moves m on m.admin_id = a.id
      where a.role = 'admin'
      group by a.id, w.balance
      order by coalesce(sum(m.house_amount), 0) desc, a.username
    `);
    return res.rows;
  }

  // Players, with their own numbers. adminId null means every player (superadmin only).
  async players(since: Date, adminId: string | null) {
    const res = await this.db.execute<PlayerRow>(sql`
      with moves as (${this.moves(since, adminId)})
      select
        p.id,
        p.username,
        p.status::text as status,
        p.created_at as "createdAt",
        coalesce(w.balance, 0)::text as balance,
        (count(m.kind) filter (where m.kind = 'bet'))::int as bets,
        coalesce(sum(case when m.kind in ('bet', 'refund') then m.house_amount else 0 end), 0)::text as turnover,
        coalesce(sum(m.house_amount), 0)::text as "houseProfit",
        max(m.created_at) as "lastBetAt"
      from users p
      left join wallets w on w.user_id = p.id
      left join moves m on m.player_id = p.id
      where p.role = 'player' and (${adminId}::uuid is null or p.parent_id = ${adminId}::uuid)
      group by p.id, w.balance
      order by coalesce(sum(m.house_amount), 0) desc, p.username
    `);
    return res.rows;
  }

  // Where all the chips are
  async economy() {
    const res = await this.db.execute<EconomyRow>(sql`
      select
        (
          select coalesce(sum(e.amount), 0)
          from ledger_entries e
          join ledger_transactions t on t.id = e.transaction_id
          where t.type = 'mint' and e.amount > 0
        )::text as minted,
        (select coalesce(-sum(balance), 0) from wallets where is_system)::text as circulation,
        (select coalesce(sum(balance), 0) from wallets where is_system)::text as "reserveBank",
        (select count(*) from users where role = 'admin')::int as admins,
        (select count(*) from users where role = 'player')::int as players
    `);
    return res.rows[0];
  }
}
