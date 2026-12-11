import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';
import { formatChips, formatSigned } from '../lib/format';
import type { FairSeed } from '../types';
import GameInfo from './GameInfo';
import ListHeader from './ListHeader';

export interface Session {
  balance: bigint; // your chips when you opened the game
  at: number; // when you opened it
}

interface Item {
  id: string;
  time: string;
  bet: bigint;
  payout: bigint | null; // null = still in play
  label: string;
}

type HistRow = {
  roundId: string;
  bet: string;
  payout: string;
  summary: string | null;
  roll: string | null;
  createdAt: string;
};

type CrashRow = {
  id: string;
  bet: string;
  payout: string | null;
  cashoutX100: number | null;
  status: string;
  createdAt: string;
};

// The right-hand panel: session stats, odds, recent results and the fairness fingerprint
export default function GameSidebar({ gameId, session }: { gameId: string; session: Session | null }) {
  const { balance } = useAuth();
  const crash = gameId === 'crash';
  const [items, setItems] = useState<Item[] | null>(null);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(10);
  const [seed, setSeed] = useState<FairSeed | null>(null);

  // Reload whenever your balance changes, which happens after every round
  useEffect(() => {
    let cancelled = false;

    const load = crash
      ? api<{ rows: CrashRow[]; total: number }>('/crash/my-bets?limit=50').then((r) => ({
          total: r.total,
          items: r.rows.map<Item>((x) => ({
            id: x.id,
            time: x.createdAt,
            bet: BigInt(x.bet),
            payout:
              x.status === 'voided' ? BigInt(x.bet) : x.payout === null ? null : BigInt(x.payout),
            label:
              x.status === 'voided'
                ? 'Refunded'
                : x.payout === null
                  ? 'In play'
                  : x.cashoutX100
                    ? `Cashed out ${(x.cashoutX100 / 100).toFixed(2)}×`
                    : 'Crashed',
          })),
        }))
      : api<{ rows: HistRow[]; total: number }>(`/games/history?game=${gameId}&limit=50`).then((r) => ({
          total: r.total,
          items: r.rows.map<Item>((x) => ({
            id: x.roundId,
            time: x.createdAt,
            bet: BigInt(x.bet),
            payout: BigInt(x.payout),
            label: x.summary ?? x.roll ?? '—',
          })),
        }));

    load
      .then((r) => {
        if (cancelled) return;
        setItems(r.items);
        setTotal(r.total);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });

    if (!crash) {
      api<FairSeed>('/fair/seed')
        .then((s) => {
          if (!cancelled) setSeed(s);
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [gameId, crash, balance]);

  const mine = session ? (items ?? []).filter((i) => new Date(i.time).getTime() >= session.at - 2000) : [];
  const finished = mine.filter((i) => i.payout !== null);
  const wins = finished.filter((i) => (i.payout ?? 0n) > i.bet).length;
  const rate = finished.length > 0 ? Math.round((wins / finished.length) * 100) : 0;
  const profit = session && balance !== null ? BigInt(balance) - session.balance : 0n;

  return (
    <>
      <div className="card">
        <h2>This session</h2>
        <div className="stats4">
          <div>
            <span>Profit</span>
            <strong className={profit > 0n ? 'win-text' : profit < 0n ? 'lose-text' : ''}>
              {formatSigned(profit)}
            </strong>
          </div>
          <div>
            <span>Rounds</span>
            <strong>{finished.length}</strong>
          </div>
          <div>
            <span>Wins</span>
            <strong>{wins}</strong>
          </div>
          <div>
            <span>Win rate</span>
            <strong>{rate}%</strong>
          </div>
        </div>
      </div>

      <GameInfo gameId={gameId} />

      <div className="card">
        <ListHeader
          title="Recent results"
          total={total}
          loaded={items !== null}
          limit={limit}
          onLimitChange={setLimit}
        />
        {items === null ? (
          <p className="muted">Loading…</p>
        ) : items.length === 0 ? (
          <p className="muted">No rounds yet.</p>
        ) : (
          <ul className="rlist">
            {items.slice(0, limit).map((i) => {
              const p = i.payout === null ? null : i.payout - i.bet;
              return (
                <li key={i.id}>
                  <div>
                    <div>{i.label}</div>
                    <div className="sub">
                      {new Date(i.time).toLocaleTimeString()} · bet {formatChips(i.bet)}
                    </div>
                  </div>
                  <strong className={p === null ? 'muted' : p > 0n ? 'win-text' : p < 0n ? 'lose-text' : ''}>
                    {p === null ? '…' : formatSigned(p)}
                  </strong>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {!crash && (
        <div className="card">
          <h2>Fairness</h2>
          {seed ? (
            <>
              <p className="small muted">Fingerprint of the secret for your next bets</p>
              <p className="mono">{seed.serverSeedHash.slice(0, 32)}…</p>
              <p className="small muted">Bets on this seed so far: {seed.nonce}</p>
            </>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </div>
      )}
    </>
  );
}