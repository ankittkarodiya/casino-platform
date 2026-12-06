import { useEffect, useState } from 'react';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import type { AuditRow, Paged } from '../../dashTypes';

const LIMIT = 20;

export default function AuditPage() {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<Paged<AuditRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Paged<AuditRow>>(`/reports/audit?limit=${LIMIT}&offset=${offset}`)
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
      <PageHeader title="Audit Logs" subtitle="Every admin action is recorded and cannot be edited" />
      {error && <div className="msg err">{error}</div>}

      <div className="card">
        {page === null ? (
          <p className="muted">Loading…</p>
        ) : page.rows.length === 0 ? (
          <p className="muted">No actions recorded yet.</p>
        ) : (
          <>
            <div className="table-wrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th className="num">Amount</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="first muted small">{new Date(r.createdAt).toLocaleString()}</td>
                      <td data-label="Actor">{r.actor}</td>
                      <td data-label="Action">
                        <span className="tbadge mono">{r.action}</span>
                      </td>
                      <td data-label="Target">{r.target ?? '—'}</td>
                      <td className="num" data-label="Amount">{r.amount ? formatChips(r.amount) : '—'}</td>
                      <td className="muted small" data-label="IP">{r.ip ?? '—'}</td>
                    </tr>
                  ))}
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