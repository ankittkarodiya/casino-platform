import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import AdminReportRow from '../components/AdminReportRow';
import KpiCard from '../components/KpiCard';
import ReportPanel from '../components/ReportPanel';
import { api, errorMessage } from '../lib/api';
import { formatChips } from '../lib/format';
import { reportQuery } from '../lib/reportQuery';
import type { AdminRow, Economy } from '../reportTypes';
import type { IntegrityResult } from '../types';

export default function SuperAdminPage() {
  const { refreshBalance } = useAuth();
  const [days, setDays] = useState(30);
  const [admins, setAdmins] = useState<AdminRow[] | null>(null);
  const [economy, setEconomy] = useState<Economy | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);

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

  async function runIntegrity() {
    try {
      setIntegrity(await api<IntegrityResult>('/ledger/integrity'));
    } catch (err) {
      setMsg({ kind: 'err', text: errorMessage(err) });
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Superadmin dashboard</h1>
          <p className="muted">
            Credits are minted out of the Reserve Bank. Click an admin to see their players.
          </p>
        </div>
        <button className="btn ghost" onClick={runIntegrity}>
          Run integrity check
        </button>
      </div>

      {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}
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

      {economy && (
        <div className="kpi-grid standalone">
          <KpiCard label="Reserve Bank" value={formatChips(economy.reserveBank)} sub="the house wallet" />
          <KpiCard label="Chips minted" value={formatChips(economy.minted)} sub="created, all time" />
          <KpiCard label="In circulation" value={formatChips(economy.circulation)} sub="held by admins and players" />
          <KpiCard label="Admins" value={formatChips(economy.admins)} />
          <KpiCard label="Players" value={formatChips(economy.players)} />
        </div>
      )}

      <ReportPanel
        title="House performance"
        subtitle="All admins and players combined"
        days={days}
        onDaysChange={setDays}
      />

      <div className="card">
        <div className="panel-head">
          <div>
            <h2>Admins</h2>
            <p className="muted small">Numbers cover the last {days} days. Click a name to open their players.</p>
          </div>
        </div>
        {admins === null ? (
          <p className="muted">Loading…</p>
        ) : admins.length === 0 ? (
          <p className="muted">No admins yet. Add one below.</p>
        ) : (
          <div className="table-wrap">
            <table>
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
                {admins.map((a) => (
                  <AdminReportRow
                    key={a.id}
                    admin={a}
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
    </>
  );
}







































// import { useCallback, useEffect, useState, type FormEvent } from 'react';
// import { useAuth } from '../auth/AuthContext';
// import ManageRow from '../components/ManageRow';
// import { api, errorMessage } from '../lib/api';
// import { formatChips } from '../lib/format';
// import type { IntegrityResult, ManagedUser } from '../types';

// export default function SuperAdminPage() {
//   const { refreshBalance } = useAuth();
//   const [all, setAll] = useState<ManagedUser[] | null>(null);
//   const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
//   const [username, setUsername] = useState('');
//   const [password, setPassword] = useState('');
//   const [integrity, setIntegrity] = useState<IntegrityResult | null>(null);

//   const load = useCallback(async () => {
//     setAll(await api<ManagedUser[]>('/users'));
//   }, []);

//   useEffect(() => {
//     load().catch((e) => setMsg({ kind: 'err', text: errorMessage(e) }));
//   }, [load]);

//   async function run(success: string, fn: () => Promise<unknown>) {
//     setMsg(null);
//     try {
//       await fn();
//       await Promise.all([load(), refreshBalance()]);
//       setMsg({ kind: 'ok', text: success });
//     } catch (err) {
//       setMsg({ kind: 'err', text: errorMessage(err) });
//     }
//   }

//   async function createAdmin(e: FormEvent) {
//     e.preventDefault();
//     await run(`Admin "${username}" created`, () =>
//       api('/users/admins', { method: 'POST', body: { username, password } }),
//     );
//     setUsername('');
//     setPassword('');
//   }

//   async function runIntegrity() {
//     try {
//       setIntegrity(await api<IntegrityResult>('/ledger/integrity'));
//     } catch (err) {
//       setMsg({ kind: 'err', text: errorMessage(err) });
//     }
//   }

//   const admins = all?.filter((u) => u.role === 'admin') ?? [];
//   const players = all?.filter((u) => u.role === 'player') ?? [];
//   const nameOf = (id: string | null) => all?.find((u) => u.id === id)?.username;

//   const toggle = (u: ManagedUser) => () =>
//     run(`${u.username} is now ${u.status === 'active' ? 'suspended' : 'active'}`, () =>
//       api(`/users/${u.id}/status`, {
//         method: 'PATCH',
//         body: { status: u.status === 'active' ? 'suspended' : 'active' },
//       }),
//     );

//   return (
//     <>
//       <h1>Superadmin dashboard</h1>
//       <p className="muted">
//         Credits are minted out of the Reserve Bank (shown top right as a negative number). The whole system always adds up to zero.
//       </p>

//       {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}

//       <div className="card">
//         <h2>Ledger integrity</h2>
//         <button className="btn ghost" onClick={runIntegrity}>Run check</button>
//         {integrity && (
//           <div className={`msg ${integrity.ok ? 'ok' : 'err'}`}>
//             {integrity.ok ? 'Balanced: no chips were created or lost.' : 'MISMATCH FOUND.'}
//             <div className="small">
//               Sum of all wallets: {formatChips(integrity.sumOfAllWalletBalances)} · Sum of all ledger entries:{' '}
//               {formatChips(integrity.sumOfAllLedgerEntries)} · Wallets that disagree with their entries:{' '}
//               {integrity.walletsWhereBalanceDiffersFromEntries}
//             </div>
//           </div>
//         )}
//       </div>

//       <div className="card">
//         <h2>Add an admin</h2>
//         <form className="form-row" onSubmit={createAdmin}>
//           <input className="input" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
//           <input className="input" type="password" placeholder="password (8+ characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
//           <button className="btn primary" disabled={!username || password.length < 8}>
//             Create admin
//           </button>
//         </form>
//       </div>

//       <div className="card">
//         <h2>Admins</h2>
//         {all === null ? (
//           <p className="muted">Loading…</p>
//         ) : admins.length === 0 ? (
//           <p className="muted">No admins yet. Add one above.</p>
//         ) : (
//           <div className="table-wrap">
//             <table>
//               <thead>
//                 <tr>
//                   <th>Admin</th>
//                   <th>Status</th>
//                   <th className="num">Credits</th>
//                   <th>Amount</th>
//                   <th>Actions</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {admins.map((a) => (
//                   <ManageRow
//                     key={a.id}
//                     user={a}
//                     actions={[
//                       {
//                         label: 'Mint',
//                         run: (amount) =>
//                           run(`Minted ${formatChips(amount)} to ${a.username}`, () =>
//                             api('/ledger/mint', {
//                               method: 'POST',
//                               body: { adminId: a.id, amount },
//                               idempotencyKey: crypto.randomUUID(),
//                             }),
//                           ),
//                       },
//                     ]}
//                     onToggleStatus={toggle(a)}
//                   />
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </div>

//       <div className="card">
//         <h2>All players</h2>
//         {players.length === 0 ? (
//           <p className="muted">No players yet.</p>
//         ) : (
//           <div className="table-wrap">
//             <table>
//               <thead>
//                 <tr>
//                   <th>Player</th>
//                   <th>Status</th>
//                   <th className="num">Chips</th>
//                   <th></th>
//                   <th>Actions</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {players.map((p) => (
//                   <ManageRow
//                     key={p.id}
//                     user={p}
//                     ownerName={nameOf(p.parentId)}
//                     actions={[]}
//                     onToggleStatus={toggle(p)}
//                   />
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </div>
//     </>
//   );
// }