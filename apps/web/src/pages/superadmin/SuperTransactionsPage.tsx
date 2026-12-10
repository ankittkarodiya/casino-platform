import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import ListHeader from '../../components/ListHeader';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import TxTable from '../../components/TxTable';
import { api, errorMessage } from '../../lib/api';
import { formatChips } from '../../lib/format';
import { usePaged } from '../../lib/usePaged';
import type { TxRow } from '../../dashTypes';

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

  // The transactions of the open group
  const list = usePaged<TxRow>(
    '/reports/transactions',
    { adminId: openId ?? undefined, kind },
    { limit: 20, enabled: openId !== null },
  );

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
              onClick={() => setKind(k.id)}
            >
              {k.label}
            </button>
          ))}
        </div>
      </PageHeader>

      {error && <div className="msg err">{error}</div>}
      {list.error && <div className="msg err">{list.error}</div>}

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
              <button
                type="button"
                className="group-head"
                onClick={() => setOpenId((cur) => (cur === g.id ? null : g.id))}
                aria-expanded={open}
              >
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
                  <ListHeader
                    total={list.total}
                    loaded={list.loaded}
                    limit={list.limit}
                    onLimitChange={list.setLimit}
                  />
                  {list.rows === null ? (
                    <p className="muted">Loading…</p>
                  ) : (
                    <>
                      <TxTable rows={list.rows} />
                      <Pager
                        offset={list.offset}
                        limit={list.limit}
                        total={list.total}
                        onChange={list.setOffset}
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