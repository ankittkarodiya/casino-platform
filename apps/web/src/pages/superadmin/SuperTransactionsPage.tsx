import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import TxTable from '../../components/TxTable';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import type { Paged, TxRow } from '../../dashTypes';

const LIMIT = 20;
type Kind = 'credits' | 'games' | 'all';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'credits', label: 'Credits' },
  { id: 'games', label: 'Games' },
  { id: 'all', label: 'All' },
];

interface GroupRow {
  id: string;
  username: string;
  status: 'active' | 'suspended';
  count: number;
  lastAt: string | null;
}

export default function SuperTransactionsPage() {
  const [kind, setKind] = useState<Kind>('credits');
  const [groups, setGroups] = useState<GroupRow[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<Paged<TxRow> | null>(null);
  const [error, setError] = useState<string | null>(null);

  // One group per admin. The first one starts open.
  useEffect(() => {
    let cancelled = false;
    api<GroupRow[]>('/reports/transaction-groups')
      .then((g) => {
        if (cancelled) return;
        setGroups(g);
        setOpenId((cur) => cur ?? g[0]?.id ?? null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load the transactions of the open group
  useEffect(() => {
    if (!openId) return;
    let cancelled = false;
    setPage(null);
    api<Paged<TxRow>>(`/reports/transactions?adminId=${openId}&kind=${kind}&limit=${LIMIT}&offset=${offset}`)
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
  }, [openId, kind, offset]);

  function toggle(id: string) {
    setOffset(0);
    setOpenId((cur) => (cur === id ? null : id));
  }

  function pickKind(k: Kind) {
    setKind(k);
    setOffset(0);
  }

  return (
    <>
      <PageHeader
        title="Transactions"
        subtitle="Grouped by admin: credits minted to them, their give and reclaim moves, and their players' game activity"
      >
        <div className="range">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              className={k.id === kind ? 'seg on' : 'seg'}
              onClick={() => pickKind(k.id)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <div className="msg err">{error}</div>}

      {groups === null ? (
        <p className="muted">Loading…</p>
      ) : groups.length === 0 ? (
        <div className="card">
          <p className="muted">No admins yet.</p>
        </div>
      ) : (
        groups.map((g) => {
          const open = g.id === openId;
          return (
            <div key={g.id} className="card group">
              <button type="button" className="group-head" onClick={() => toggle(g.id)} aria-expanded={open}>
                <span className="group-title">
                  {g.username}
                  <span className={`badge ${g.status}`}>{g.status}</span>
                </span>
                <span className="group-meta">
                  <span>{formatChips(g.count)} transactions</span>
                  <span>{g.lastAt ? `last ${new Date(g.lastAt).toLocaleString()}` : 'no activity'}</span>
                  {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </span>
              </button>

              {open && (
                <div className="group-body">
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
              )}
            </div>
          );
        })
      )}
    </>
  );
}