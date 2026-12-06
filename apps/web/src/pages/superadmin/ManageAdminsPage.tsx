import { useCallback, useEffect, useState, type FormEvent } from 'react';
import AdminReportRow from '../../components/AdminReportRow';
import PageHeader from '../../components/PageHeader';
import RangeSelect from '../../components/RangeSelect';
import { api, errorMessage } from '../../lib/api';
import { reportQuery } from '../../lib/reportQuery';
import type { AdminRow } from '../../reportTypes';

export default function ManageAdminsPage() {
  const [days, setDays] = useState(30);
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    setAdmins(await api<AdminRow[]>(`/reports/admins${reportQuery(days)}`));
  }, [days]);

  useEffect(() => {
    load().catch((e) => setMsg({ kind: 'err', text: errorMessage(e) }));
  }, [load]);

  async function run(success: string, fn: () => Promise<unknown>) {
    setMsg(null);
    try {
      await fn();
      await load();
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
        subtitle="Create admins, open their players, suspend or reactivate them"
      >
        <RangeSelect value={days} onChange={setDays} />
        <button className="btn primary" onClick={() => setShowForm((s) => !s)}>
          {showForm ? 'Close' : 'Add admin'}
        </button>
      </PageHeader>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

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
        <div className="toolbar">
          <input
            className="input search"
            placeholder="Search admins"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <span className="muted small">Numbers cover the last {days} days</span>
        </div>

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
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <AdminReportRow
                    key={a.id}
                    admin={a}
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
    </>
  );
}