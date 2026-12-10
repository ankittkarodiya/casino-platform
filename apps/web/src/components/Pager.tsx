import { formatChips } from '../lib/format';

interface Props {
  offset: number;
  limit: number;
  total: number;
  onChange: (offset: number) => void;
}

export default function Pager({ offset, limit, total, onChange }: Props) {
  if (total === 0) return null;

  const from = offset + 1;
  const to = Math.min(offset + limit, total);
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.floor(offset / limit) + 1;

  return (
    <div className="pager">
      <span className="muted small">
        Showing {formatChips(from)}–{formatChips(to)} of {formatChips(total)}
      </span>
      <div className="inline-form">
        <button
          className="btn small ghost"
          disabled={offset === 0}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          ← Previous
        </button>
        <span className="muted small">
          Page {page} of {pages}
        </span>
        <button
          className="btn small ghost"
          disabled={offset + limit >= total}
          onClick={() => onChange(offset + limit)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}