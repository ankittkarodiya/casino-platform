import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import KpiCard from '../../components/KpiCard';
import PageHeader from '../../components/PageHeader';
import TxTable from '../../components/TxTable';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { Paged, TxRow } from '../../dashTypes';
import type { AdminRow, Economy } from '../../reportTypes';

export default function CreditsPage() {
  const { refreshBalance } = useAuth();
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [economy, setEconomy] = useState<Economy | null>(null);
  const [mints, setMints] = useState<TxRow[] | null>(null);
  const [adminId, setAdminId] = useState('');
  const [amount, setAmount] = useState('1000');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    const [a, e, m] = await Promise.all([
      api<AdminRow[]>(`/reports/admins${reportQuery(30)}`),
      api<Economy>('/reports/economy'),
      api<Paged<TxRow>>('/reports/transactions?type=mint&limit=10'),
    ]);
    setAdmins(a);
    setEconomy(e);
    setMints(m.rows);
  }, []);

  useEffect(() => {
    load().catch((e) => setMsg({ kind: 'err', text: errorMessage(e) }));
  }, [load]);

  const active = admins.filter((a) => a.status === 'active');
  const n = Number(amount);
  const valid = adminId !== '' && Number.isInteger(n) && n >= 1 && n <= 1_000_000_000;

  async function mint() {
    setMsg(null);
    try {
      await api('/ledger/mint', {
        method: 'POST',
        body: { adminId, amount: n },
        idempotencyKey: crypto.randomUUID(),
      });
      await Promise.all([load(), refreshBalance()]);
      const name = admins.find((a) => a.id === adminId)?.username ?? 'admin';
      setMsg({ kind: 'ok', text: `Minted ${formatChips(n)} to ${name}` });
    } catch (err) {
      setMsg({ kind: 'err', text: errorMessage(err) });
    }
  }

  return (
    <>
      <PageHeader
        title="Credit Management"
        subtitle="New credits are created from the Reserve Bank and given to admins"
      />

      <div className="kpi-grid standalone">
        <KpiCard icon="coins" label="Reserve Bank" value={economy ? formatChips(economy.reserveBank) : '…'} sub="the house wallet" />
        <KpiCard icon="chart" label="Chips minted" value={economy ? formatChips(economy.minted) : '…'} sub="all time" />
        <KpiCard icon="grid" label="In circulation" value={economy ? formatChips(economy.circulation) : '…'} sub="admins and players" />
      </div>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

      <div className="cols-2">
        <div className="card">
          <h2>Mint credits</h2>
          <div className="field">
            <label>Admin</label>
            <select className="select full" value={adminId} onChange={(e) => setAdminId(e.target.value)}>
              <option value="">Choose an admin…</option>
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.username} (holds {formatChips(a.credits)})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Amount</label>
            <input
              className="input"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </div>
          <button className="btn primary block" disabled={!valid} onClick={mint}>
            Mint credits
          </button>
        </div>

        <div className="card">
          <h2>Admin credit balances</h2>
          {admins.length === 0 ? (
            <p className="muted">No admins yet.</p>
          ) : (
            <ul className="status-list">
              {admins.map((a) => (
                <li key={a.id}>
                  <span>{a.username}</span>
                  <strong>{formatChips(a.credits)}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Recent mints</h2>
        {mints === null ? <p className="muted">Loading…</p> : <TxTable rows={mints} />}
      </div>
    </>
  );
}