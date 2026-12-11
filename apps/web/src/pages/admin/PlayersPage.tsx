import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthContext';
import ManageRow from '../../components/ManageRow';
import PageHeader from '../../components/PageHeader';
import RangeSelect from '../../components/RangeSelect';
import ResetPasswordDialog from '../../components/ResetPasswordDialog';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { PlayerReportRow } from '../../reportTypes';

export default function PlayersPage() {
  const { balance, refreshBalance } = useAuth();
  const [days, setDays] = useState(30);
  const [players, setPlayers] = useState<PlayerReportRow[] | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetTarget, setResetTarget] = useState<PlayerReportRow | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setPlayers(await api<PlayerReportRow[]>(`/reports/players${reportQuery(days)}`));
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

  async function createPlayer(e: FormEvent) {
    e.preventDefault();
    await run(`Player "${username}" created`, () =>
      api('/users/players', { method: 'POST', body: { username, password } }),
    );
    setUsername('');
    setPassword('');
  }

  const shown = (players ?? []).filter((p) =>
    p.username.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeader
        title="Players"
        subtitle={`You hold ${formatChips(balance ?? 0)} credits. Profit / loss is each player's result over the selected period (green = the player is up).`}
      >
        <RangeSelect value={days} onChange={setDays} />
        <button className="btn primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Close' : 'Add player'}
        </button>
      </PageHeader>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

      {showForm && (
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
      )}

      <div className="card">
        <div className="listhead">
          <div className="listtitle">
            <h2>Your players</h2>
            <span className="count">
              {players === null
                ? '…'
                : search.trim()
                  ? `${shown.length} of ${players.length}`
                  : `${players.length} total`}
            </span>
          </div>
          <input
            className="input search"
            placeholder="Search players"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {players === null ? (
          <p className="muted">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="muted">{players.length === 0 ? 'No players yet. Add one above.' : 'No player matches your search.'}</p>
        ) : (
          <div className="table-wrap">
            <table className="stack">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Status</th>
                  <th className="num">Chips</th>
                  <th className="num">Bets</th>
                  <th className="num">Profit / loss</th>
                  <th>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <ManageRow
                    key={p.id}
                    user={p}
                    onReset={() => setResetTarget(p)}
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