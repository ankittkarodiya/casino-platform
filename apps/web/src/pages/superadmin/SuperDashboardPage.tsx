import { useEffect, useState } from 'react';
import DailyBars from '../../components/DailyBars';
import KpiCard from '../../components/KpiCard';
import PageHeader from '../../components/PageHeader';
import RangeSelect from '../../components/RangeSelect';
import StatusPanel from '../../components/StatusPanel';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { DayRow, Economy, ReportSummary } from '../../reportTypes';
import type { IntegrityResult } from '../../types';

export default function SuperDashboardPage() {
  const [days, setDays] = useState(30);
  const [economy, setEconomy] = useState<Economy | null>(null);
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [daily, setDaily] = useState<DayRow[]>([]);
  const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<Economy>('/reports/economy'),
      api<ReportSummary>(`/reports/summary${reportQuery(days)}`),
      api<DayRow[]>(`/reports/daily${reportQuery(days)}`),
    ])
      .then(([e, s, d]) => {
        if (cancelled) return;
        setEconomy(e);
        setSummary(s);
        setDaily(d);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [days]);

  async function runIntegrity() {
    try {
      setIntegrity(await api<IntegrityResult>('/ledger/integrity'));
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  const profit = summary ? BigInt(summary.houseProfit) : 0n;

  return (
    <>
      <PageHeader title="Super Admin Dashboard" subtitle="Complete control over the platform">
        <button className="btn ghost" onClick={runIntegrity}>
          Run integrity check
        </button>
        <RangeSelect value={days} onChange={setDays} />
      </PageHeader>

      {error && <div className="msg err">{error}</div>}
      {integrity && (
        <div className={`msg ${integrity.ok ? 'ok' : 'err'}`}>
          {integrity.ok ? 'Balanced: no chips were created or lost.' : 'MISMATCH FOUND.'}
          <div className="small">
            Sum of all wallets: {formatChips(integrity.sumOfAllWalletBalances)} · Sum of all ledger entries:{' '}
            {formatChips(integrity.sumOfAllLedgerEntries)} · Wallets that disagree with their entries:{' '}
            {integrity.walletsWhereBalanceDiffersFromEntries}
          </div>
        </div>
      )}

      <div className="kpi-grid standalone">
        <KpiCard
          icon="users"
          label="Total admins"
          value={economy ? formatChips(economy.admins) : '…'}
          sub={economy ? `${economy.players} players` : undefined}
        />
        <KpiCard
          icon="coins"
          label="Chips minted"
          value={economy ? formatChips(economy.minted) : '…'}
          sub="created, all time"
        />
        <KpiCard
          icon="chart"
          label="House profit"
          value={summary ? formatSigned(profit) : '…'}
          tone={profit > 0n ? 'good' : profit < 0n ? 'bad' : 'neutral'}
          sub={`last ${days} days`}
        />
        <KpiCard
          icon="grid"
          label="In circulation"
          value={economy ? formatChips(economy.circulation) : '…'}
          sub="held by admins and players"
        />
      </div>

      <div className="cols-2">
        <div className="card">
          <h2>Revenue overview</h2>
          <DailyBars
            signed
            title="House profit per day"
            points={daily.map((d) => ({ label: d.day, value: Number(d.houseProfit) }))}
          />
          <div className="gap" />
          <DailyBars
            title="Turnover per day"
            points={daily.map((d) => ({ label: d.day, value: Number(d.turnover) }))}
          />
        </div>

        <StatusPanel />
      </div>
    </>
  );
}