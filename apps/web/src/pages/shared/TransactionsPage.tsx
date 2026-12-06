import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import TxTable from '../../components/TxTable';
import { api, errorMessage } from '../../lib/api';
import type { Paged, TxRow } from '../../dashTypes';

const LIMIT = 20;
type Kind = 'credits' | 'games' | 'all';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'credits', label: 'Credits' },
  { id: 'games', label: 'Games' },
  { id: 'all', label: 'All' },
];

export default function TransactionsPage() {
  const { user } = useAuth();
  const [kind, setKind] = useState<Kind>('credits');
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<Paged<TxRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Paged<TxRow>>(`/reports/transactions?kind=${kind}&limit=${LIMIT}&offset=${offset}`)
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
  }, [kind, offset]);

  function pick(k: Kind) {
    setKind(k);
    setOffset(0);
    setPage(null);
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle={
          user?.role === 'superadmin'
            ? 'Every movement of chips across the platform'
            : 'Credit movements and game activity for you and your players'
        }
      >
        <div className="range">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              className={k.id === kind ? 'seg on' : 'seg'}
              onClick={() => pick(k.id)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <div className="msg err">{error}</div>}

      <div className="card">
        {page === null ? (
          <p className="muted">Loading…</p>
        ) : (
          <>
            <TxTable rows={page.rows} />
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