import { useEffect, useState } from 'react';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { activityLabel, gameName } from '../../lib/labels';
import type { ActivityRow, Paged } from '../../dashTypes';

const LIMIT = 20;

export default function HistoryPage() {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<Paged<ActivityRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Paged<ActivityRow>>(`/reports/my-activity?limit=${LIMIT}&offset=${offset}`)
      .then((p) => {
        if (!cancelled) {
          setPage(p);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [offset]);

  return (
    <>
      <PageHeader title="History" subtitle="Every change to your chip balance, newest first" />
      {error && <div className="msg err">{error}</div>}

      <div className="card">
        {page === null ? (
          <p className="muted">Loading…</p>
        ) : page.rows.length === 0 ? (
          <p className="muted">Nothing yet.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Type</th>
                    <th>Game</th>
                    <th className="num">Amount</th>
                    <th className="num">Balance after</th>
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((r) => {
                    const amt = BigInt(r.amount);
                    return (
                      <tr key={r.id}>
                        <td className="first muted small">{new Date(r.createdAt).toLocaleString()}</td>
                        <td data-label="Type">
                          <span className="tbadge">{activityLabel(r.type, r.amount)}</span>
                        </td>
                        <td data-label="Game">{gameName(r.game)}</td>
                        <td className={`num ${amt > 0n ? 'win-text' : 'lose-text'}`} data-label="Amount">
                          {formatSigned(amt)}
                        </td>
                        <td className="num" data-label="Balance after">{formatChips(r.balanceAfter)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pager
              offset={offset}
              limit={LIMIT}
              count={page.rows.length}
              hasMore={page.hasMore}
              onChange={setOffset}
            />
          </>
        )}
      </div>
    </>
  );
}