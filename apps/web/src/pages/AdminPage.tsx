import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import KpiCard from '../components/KpiCard';
import ManageRow from '../components/ManageRow';
import ReportPanel from '../components/ReportPanel';
import SectionNav, { type NavItem } from '../components/SectionNav';
import { api, errorMessage } from '../lib/api';
import { formatChips } from '../lib/format';
import type { ManagedUser } from '../types';

const NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'performance', label: 'Performance', icon: 'chart' },
  { id: 'players', label: 'Players', icon: 'users' },
  { id: 'add-player', label: 'Add player', icon: 'userplus' },
];

export default function AdminPage() {
  const { balance, refreshBalance } = useAuth();
  const [days, setDays] = useState(30);
  const [players, setPlayers] = useState<ManagedUser[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => {
    setPlayers(await api<ManagedUser[]>('/users'));
  }, []);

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

  async function createPlayer(e: FormEvent) {
    e.preventDefault();
    await run(`Player "${username}" created`, () =>
      api('/users/players', { method: 'POST', body: { username, password } }),
    );
    setUsername('');
    setPassword('');
  }

  return (
    <div className="dash">
      <SectionNav title="Admin" items={NAV} />

      <div className="dash-main">
        <section id="overview" className="section">
          <div className="page-head">
            <div>
              <h1>Admin dashboard</h1>
              <p className="muted">You can only see and manage your own players.</p>
            </div>
          </div>

          {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

          <div className="kpi-grid standalone">
            <KpiCard label="Your credits" value={formatChips(balance ?? 0)} sub="available to give" />
            <KpiCard label="Players" value={String(players?.length ?? 0)} sub="created by you" />
          </div>
        </section>

        <section id="performance" className="section">
          <ReportPanel
            title="Your players' activity"
            subtitle="Only players you created"
            days={days}
            onDaysChange={setDays}
          />
        </section>

        <section id="players" className="section">
          <div className="card">
            <h2>Your players</h2>
            {players === null ? (
              <p className="muted">Loading…</p>
            ) : players.length === 0 ? (
              <p className="muted">No players yet. Add one below.</p>
            ) : (
              <div className="table-wrap">
                <table className="stack">
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Status</th>
                      <th className="num">Chips</th>
                      <th>Amount</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((p) => (
                      <ManageRow
                        key={p.id}
                        user={p}
                        actions={[
                          {
                            label: 'Give',
                            run: (amount) =>
                              run(`Gave ${formatChips(amount)} to ${p.username}`, () =>
                                api('/ledger/give', {
                                  method: 'POST',
                                  body: { playerId: p.id, amount },
                                  idempotencyKey: crypto.randomUUID(),
                                }),
                              ),
                          },
                          {
                            label: 'Reclaim',
                            variant: 'ghost',
                            run: (amount) =>
                              run(`Reclaimed ${formatChips(amount)} from ${p.username}`, () =>
                                api('/ledger/reclaim', {
                                  method: 'POST',
                                  body: { playerId: p.id, amount },
                                  idempotencyKey: crypto.randomUUID(),
                                }),
                              ),
                          },
                        ]}
                        onToggleStatus={() =>
                          run(`${p.username} is now ${p.status === 'active' ? 'suspended' : 'active'}`, () =>
                            api(`/users/${p.id}/status`, {
                              method: 'PATCH',
                              body: { status: p.status === 'active' ? 'suspended' : 'active' },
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
        </section>

        <section id="add-player" className="section">
          <div className="card">
            <h2>Add a player</h2>
            <form className="form-row" onSubmit={createPlayer}>
              <input className="input" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
              <input className="input" type="password" placeholder="password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button className="btn primary" disabled={!username || password.length < 8}>
                Create player
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}