import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import ReportPanel from '../../components/ReportPanel';
import { api } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { reportQuery } from '../../lib/reportQuery';
import type { AdminRow } from '../../reportTypes';

export default function ReportsPage() {
  const { user } = useAuth();
  const isSuper = user?.role === 'superadmin';
  const [days, setDays] = useState(30);
  const [admins, setAdmins] = useState<AdminRow[]>([]);

  useEffect(() => {
    if (!isSuper) return;
    let cancelled = false;
    api<AdminRow[]>(`/reports/admins${reportQuery(days)}`)
      .then((a) => {
        if (!cancelled) setAdmins(a);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [days, isSuper]);

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={isSuper ? 'Gross gaming revenue across the platform' : 'Gross gaming revenue from your players'}
      />

      <ReportPanel
        title={isSuper ? 'House performance' : "Your players' performance"}
        days={days}
        onDaysChange={setDays}
      />

      {isSuper && (
        <div className="card">
          <h2>Performance by admin</h2>
          {admins.length === 0 ? (
            <p className="muted">No admins yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>Admin</th>
                    <th className="num">Players</th>
                    <th className="num">Turnover</th>
                    <th className="num">Paid out</th>
                    <th className="num">House profit</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.map((a) => {
                    const p = BigInt(a.houseProfit);
                    return (
                      <tr key={a.id}>
                        <td className="first">
                          <Link className="row-link" to={`/superadmin/admins/${a.id}`}>
                            {a.username}
                          </Link>
                        </td>
                        <td className="num" data-label="Players">{a.players}</td>
                        <td className="num" data-label="Turnover">{formatChips(a.turnover)}</td>
                        <td className="num" data-label="Paid out">{formatChips(a.paidOut)}</td>
                        <td
                          className={`num ${p > 0n ? 'win-text' : p < 0n ? 'lose-text' : ''}`}
                          data-label="House profit"
                        >
                          {formatSigned(p)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </>
  );
}