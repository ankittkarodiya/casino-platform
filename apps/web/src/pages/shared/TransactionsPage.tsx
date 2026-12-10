import { useState } from 'react';
import ListHeader from '../../components/ListHeader';
import PageHeader from '../../components/PageHeader';
import Pager from '../../components/Pager';
import TxTable from '../../components/TxTable';
import { usePaged } from '../../lib/usePaged';
import type { TxRow } from '../../dashTypes';

type Kind = 'credits' | 'games' | 'all';
const KINDS: { id: Kind; label: string }[] = [
  { id: 'credits', label: 'Credits' },
  { id: 'games', label: 'Games' },
  { id: 'all', label: 'All' },
];

export default function TransactionsPage() {
  const [kind, setKind] = useState<Kind>('credits');
  const list = usePaged<TxRow>('/reports/transactions', { kind }, { limit: 20 });

  return (
    <>
      <PageHeader title="Transactions" subtitle="Credit movements and game activity for you and your players">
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
        ) : (
          <>
            <TxTable rows={list.rows} />
            <Pager offset={list.offset} limit={list.limit} total={list.total} onChange={list.setOffset} />
          </>
        )}
      </div>
    </>
  );
}