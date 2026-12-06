import { formatChips } from '../lib/format';
import { gameName, txLabel } from '../lib/labels';
import type { TxRow } from '../dashTypes';

function details(r: TxRow): string {
  if (r.type === 'bet') return `${gameName(r.game)} · ${r.from}`;
  if (r.type === 'win' || r.type === 'refund') return `${gameName(r.game)} · ${r.to}`;
  return `${r.from} → ${r.to}`;
}

export default function TxTable({ rows }: { rows: TxRow[] }) {
  if (rows.length === 0) return <p className="muted">Nothing here yet.</p>;

  return (
    <div className="table-wrap">
      <table className="stack">
        <thead>
          <tr>
            <th>Type</th>
            <th>Details</th>
            <th className="num">Amount</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="first">
                <span className="tbadge">{txLabel(r.type)}</span>
              </td>
              <td data-label="Details">{details(r)}</td>
              <td className="num" data-label="Amount">
                {formatChips(r.amount)}
              </td>
              <td className="muted small" data-label="Time">
                {new Date(r.createdAt).toLocaleString()}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}