import ListHeader from '../../components/ListHeader';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import { formatChips } from '../../lib/format';
import { usePaged } from '../../lib/usePaged';
import type { AuditRow } from '../../dashTypes';

export default function AuditPage() {
  const list = usePaged<AuditRow>('/reports/audit', {}, { limit: 20 });

  return (
    <>
      <PageHeader title="Audit Logs" subtitle="Every admin action is recorded and cannot be edited" />
      {list.error && <div className="msg err">{list.error}</div>}

      <div className="card">
        <ListHeader
          total={list.total}
          loaded={list.loaded}
          limit={list.limit}
          onLimitChange={list.setLimit}
        />

        {list.rows === null ? (
          <p className="muted">Loading…</p>
        ) : list.rows.length === 0 ? (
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
                  {list.rows.map((r) => (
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
            <Pager offset={list.offset} limit={list.limit} total={list.total} onChange={list.setOffset} />
          </>
        )}
      </div>
    </>
  );
}