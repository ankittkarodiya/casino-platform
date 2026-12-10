import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthContext';
import AdminReportRow from '../../components/AdminReportRow';
import KpiCard from '../../components/KpiCard';
import PageHeader from '../../components/PageHeader';
import RangeSelect from '../../components/RangeSelect';
import ResetPasswordDialog from '../../components/ResetPasswordDialog';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { AdminRow, Economy } from '../../reportTypes';

export default function ManageAdminsPage() {
  const { refreshBalance } = useAuth();
  const [days, setDays] = useState(30);
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [economy, setEconomy] = useState<Economy | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetTarget, setResetTarget] = useState<AdminRow | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    const [a, e] = await Promise.all([
      api<AdminRow[]>(`/reports/admins${reportQuery(days)}`),
      api<Economy>('/reports/economy'),
    ]);
    setAdmins(a);
    setEconomy(e);
  }, [days]);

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

  async function createAdmin(e: FormEvent) {
    e.preventDefault();
    await run(`Admin "${username}" created`, () =>
      api('/users/admins', { method: 'POST', body: { username, password } }),
    );
    setUsername('');
    setPassword('');
  }

  const shown = (admins ?? []).filter((a) =>
    a.username.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeader
        title="Manage Admins"
        subtitle="Create admins, give them credits, reset forgotten passwords, open their players, suspend or reactivate them"
      >
        <RangeSelect value={days} onChange={setDays} />
        <button className="btn primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Close' : 'Add admin'}
        </button>
      </PageHeader>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

      <div className="kpi-grid standalone">
        <KpiCard icon="coins" label="Reserve Bank" value={economy ? formatChips(economy.reserveBank) : '…'} sub="the house wallet" />
        <KpiCard icon="chart" label="Chips minted" value={economy ? formatChips(economy.minted) : '…'} sub="created, all time" />
        <KpiCard icon="grid" label="In circulation" value={economy ? formatChips(economy.circulation) : '…'} sub="held by admins and players" />
      </div>

      {showForm && (
        <div className="card">
          <h2>Add an admin</h2>
          <form className="form-row" onSubmit={createAdmin}>
            <input className="input" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            <input className="input" type="password" placeholder="password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button className="btn primary" disabled={!username || password.length < 8}>
              Create admin
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <div className="listhead">
          <div className="listtitle">
            <h2>Admins</h2>
            <span className="count">
              {admins === null
                ? '…'
                : search.trim()
                  ? `${shown.length} of ${admins.length}`
                  : `${admins.length} total`}
            </span>
          </div>
          <input
            className="input search"
            placeholder="Search admins"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <p className="muted small">Numbers cover the last {days} days. New credits come out of the Reserve Bank.</p>

        {admins === null ? (
          <p className="muted">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="muted">{admins.length === 0 ? 'No admins yet.' : 'No admin matches your search.'}</p>
        ) : (
          <div className="table-wrap">
            <table className="stack">
              <thead>
                <tr>
                  <th>Admin</th>
                  <th className="num">Players</th>
                  <th className="num">Turnover</th>
                  <th className="num">House profit</th>
                  <th className="num">Credits</th>
                  <th>Mint credits</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <AdminReportRow
                    key={a.id}
                    admin={a}
                    onReset={() => setResetTarget(a)}
                    onMint={(amount) =>
                      run(`Minted ${formatChips(amount)} to ${a.username}`, () =>
                        api('/ledger/mint', {
                          method: 'POST',
                          body: { adminId: a.id, amount },
                          idempotencyKey: crypto.randomUUID(),
                        }),
                      )
                    }
                    onToggle={() =>
                      run(`${a.username} is now ${a.status === 'active' ? 'suspended' : 'active'}`, () =>
                        api(`/users/${a.id}/status`, {
                          method: 'PATCH',
                          body: { status: a.status === 'active' ? 'suspended' : 'active' },
                        }),
                      )
                    }
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {resetTarget && (
        <ResetPasswordDialog
          username={resetTarget.username}
          onClose={() => setResetTarget(null)}
          onSubmit={async (newPassword) => {
            await api(`/users/${resetTarget.id}/reset-password`, {
              method: 'POST',
              body: { newPassword },
            });
            setMsg({ kind: 'ok', text: `Password reset for ${resetTarget.username}. They are signed out.` });
          }}
        />
      )}
    </>
  );
}