import { formatChips } from '../lib/format';

interface Props {
  title?: string;
  total: number;
  loaded: boolean;
  limit: number;
  onLimitChange: (limit: number) => void;
}

// The top of every list: the total number of items, and how many to show per page
export default function ListHeader({ title, total, loaded, limit, onLimitChange }: Props) {
  return (
    <div className="listhead">
      <div className="listtitle">
        {title && <h2>{title}</h2>}
        <span className="count">{loaded ? `${formatChips(total)} total` : '…'}</span>
      </div>
      <label className="sizepick">
        <span className="muted small">Rows</span>
        <select
          className="select"
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          aria-label="Rows per page"
        >
          {[10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}