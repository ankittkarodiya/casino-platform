import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import DailyBars from '../../components/DailyBars';
import KpiCard from '../../components/KpiCard';
import PageHeader from '../../components/PageHeader';
import RangeSelect from '../../components/RangeSelect';
import TxTable from '../../components/TxTable';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { Paged, TxRow } from '../../dashTypes';
import type { DayRow, ReportSummary } from '../../reportTypes';
import type { ManagedUser } from '../../types';

export default function AdminDashboardPage() {
  const { balance } = useAuth();
  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [daily, setDaily] = useState<DayRow[]>([]);
  const [players, setPlayers] = useState<ManagedUser[] | null>(null);
  const [recent, setRecent] = useState<TxRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<ReportSummary>(`/reports/summary${reportQuery(days)}`),
      api<DayRow[]>(`/reports/daily${reportQuery(days)}`),
      api<ManagedUser[]>('/users'),
      api<Paged<TxRow>>('/reports/transactions?kind=credits&limit=6'),
    ])
      .then(([s, d, p, t]) => {
        if (cancelled) return;
        setSummary(s);
        setDaily(d);
        setPlayers(p);
        setRecent(t.rows);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  const profit = summary ? BigInt(summary.houseProfit) : 0n;
  const available = BigInt(balance ?? '0');
  const heldByPlayers = (players ?? []).reduce((t, p) => t + BigInt(p.balance), 0n);

  return (
    <>
      <PageHeader title="Admin Dashboard" subtitle="Manage your players and see how they are doing">
        <RangeSelect value={days} onChange={setDays} />
      </PageHeader>

      {error && <div className="msg err">{error}</div>}

      <div className="kpi-grid standalone">
        <KpiCard icon="users" label="Total players" value={summary ? String(summary.totalPlayers) : '…'} sub="created by you" />
        <KpiCard icon="coins" label="Your credits" value={formatChips(available)} sub="available to give" />
        <KpiCard
          icon="user"
          label="Active players"
          value={summary ? String(summary.activePlayers) : '…'}
          sub={`bet in the last ${days} days`}
        />
        <KpiCard
          icon="chart"
          label="House profit"
          value={summary ? formatSigned(profit) : '…'}
          tone={profit > 0n ? 'good' : profit < 0n ? 'bad' : 'neutral'}
          sub="from your players"
        />
      </div>

      <div className="cols-3">
        <div className="card">
          <h2>Player activity</h2>
          <DailyBars
            title="Turnover per day"
            points={daily.map((d) => ({ label: d.day, value: Number(d.turnover) }))}
          />
          <div className="gap" />
          <DailyBars
            signed
            title="House profit per day"
            points={daily.map((d) => ({ label: d.day, value: Number(d.houseProfit) }))}
          />
        </div>

        <div className="card">
          <h2>Balance summary</h2>
          <ul className="status-list">
            <li>
              <span>Available credits</span>
              <strong>{formatChips(available)}</strong>
            </li>
            <li>
              <span>Held by players</span>
              <strong>{formatChips(heldByPlayers)}</strong>
            </li>
            <li>
              <span>Total under management</span>
              <strong>{formatChips(available + heldByPlayers)}</strong>
            </li>
          </ul>
          <p className="muted small">Credits are virtual chips with no cash value.</p>
        </div>

        <div className="card">
          <div className="panel-title-row">
            <h2>Recent transactions</h2>
            <Link className="link" to="/admin/transactions">
              View all →
            </Link>
          </div>
          {recent === null ? <p className="muted">Loading…</p> : <TxTable rows={recent} />}
        </div>
      </div>
    </>
  );
}