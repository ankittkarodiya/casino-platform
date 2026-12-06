import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import KpiCard from '../../components/KpiCard';
import PageHeader from '../../components/PageHeader';
import ReportPanel from '../../components/ReportPanel';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { AdminRow, PlayerReportRow } from '../../reportTypes';

export default function AdminDetailPage() {
  const { adminId = '' } = useParams();
  const { refreshBalance } = useAuth();
  const [days, setDays] = useState(30);
  // undefined = still loading, null = no such admin
  const [admin, setAdmin] = useState<AdminRow | null | undefined>(undefined);
  const [players, setPlayers] = useState<PlayerReportRow[] | null>(null);
  const [amount, setAmount] = useState('1000');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    const [admins, p] = await Promise.all([
      api<AdminRow[]>(`/reports/admins${reportQuery(days)}`),
      api<PlayerReportRow[]>(`/reports/players${reportQuery(days, adminId)}`),
    ]);
    setAdmin(admins.find((a) => a.id === adminId) ?? null);
    setPlayers(p);
  }, [days, adminId]);

  useEffect(() => {
    load().catch((e) => setMsg({ kind: 'err', text: errorMessage(e) }));
  }, [load]);

  async function run(success: string, fn: () => Promise<unknown>) {
    setMsg(null);
    try {
      await fn();
      await Promise.all([load(), refreshBalance()]);
      setMsg({ kind: 'ok', text: success });
    } catch (err) {
      setMsg({ kind: 'err', text: errorMessage(err) });
    }
  }

  if (admin === undefined) return <p className="muted">Loading…</p>;
  if (admin === null) {
    return (
      <>
        <Link to="/superadmin/admins" className="back">← All admins</Link>
        <h1>Admin not found</h1>
      </>
    );
  }

  const n = Number(amount);
  const mintOk = Number.isInteger(n) && n >= 1 && n <= 1_000_000_000;

  return (
    <>
      <Link to="/superadmin/admins" className="back">← All admins</Link>

      <PageHeader title={admin.username} subtitle="Admin overview and their players">
        <span className={`badge ${admin.status}`}>{admin.status}</span>
        <div className="inline-form">
          <input
            className="input small"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
          <button
            className="btn primary"
            disabled={!mintOk || admin.status !== 'active'}
            onClick={() =>
              run(`Minted ${formatChips(n)} to ${admin.username}`, () =>
                api('/ledger/mint', {
                  method: 'POST',
                  body: { adminId: admin.id, amount: n },
                  idempotencyKey: crypto.randomUUID(),
                }),
              )
            }
          >
            Mint credits
          </button>
        </div>
      </PageHeader>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

      <div className="kpi-grid standalone">
        <KpiCard icon="coins" label="Credits held" value={formatChips(admin.credits)} />
        <KpiCard
          icon="users"
          label="Players"
          value={String(admin.players)}
          sub={`${admin.activePlayers} active in ${days} days`}
        />
      </div>

      <ReportPanel
        title={`${admin.username}'s performance`}
        subtitle="Only this admin's players"
        days={days}
        onDaysChange={setDays}
        adminId={adminId}
      />

      <div className="card">
        <h2>Players of {admin.username}</h2>
        {players === null ? (
          <p className="muted">Loading…</p>
        ) : players.length === 0 ? (
          <p className="muted">This admin has no players yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="stack">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Status</th>
                  <th className="num">Chips</th>
                  <th className="num">Bets</th>
                  <th className="num">Turnover</th>
                  <th className="num">Player net</th>
                  <th>Last bet</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {players.map((p) => {
                  // The player's result is the mirror image of the house's
                  const net = -BigInt(p.houseProfit);
                  return (
                    <tr key={p.id}>
                      <td className="first">{p.username}</td>
                      <td data-label="Status">
                        <span className={`badge ${p.status}`}>{p.status}</span>
                      </td>
                      <td className="num" data-label="Chips">{formatChips(p.balance)}</td>
                      <td className="num" data-label="Bets">{formatChips(p.bets)}</td>
                      <td className="num" data-label="Turnover">{formatChips(p.turnover)}</td>
                      <td
                        className={`num ${net > 0n ? 'win-text' : net < 0n ? 'lose-text' : ''}`}
                        data-label="Player net"
                      >
                        {formatSigned(net)}
                      </td>
                      <td className="muted small" data-label="Last bet">
                        {p.lastBetAt ? new Date(p.lastBetAt).toLocaleString() : '—'}
                      </td>
                      <td className="actions">
                        <button
                          className="btn small ghost"
                          onClick={() =>
                            run(`${p.username} is now ${p.status === 'active' ? 'suspended' : 'active'}`, () =>
                              api(`/users/${p.id}/status`, {
                                method: 'PATCH',
                                body: { status: p.status === 'active' ? 'suspended' : 'active' },
                              }),
                            )
                          }
                        >
                          {p.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}