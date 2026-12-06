interface Props {
  offset: number;
  limit: number;
  count: number; // rows on this page
  hasMore: boolean;
  onChange: (offset: number) => void;
}

export default function Pager({ offset, limit, count, hasMore, onChange }: Props) {
  if (offset === 0 && !hasMore) return null;
  return (
    <div className="pager">
      <span className="muted small">
        Showing {count === 0 ? 0 : offset + 1}–{offset + count}
      </span>
      <div className="inline-form">
        <button
          className="btn small ghost"
          disabled={offset === 0}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          ← Previous
        </button>
        <button className="btn small ghost" disabled={!hasMore} onClick={() => onChange(offset + limit)}>
          Next →
        </button>
      </div>
    </div>
  );
}