import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { formatChips, formatSigned } from '../lib/format';
import type { RoundRow } from '../types';

type Row = RoundRow & { summary?: string | null };

export default function RoundsTable({
  game,
  refreshKey,
}: {
  game: string;
  refreshKey: number;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Row[]>('/games/history')
      .then((all) => {
        if (!cancelled) setRows(all.filter((r) => r.game === game));
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [game, refreshKey]);

  if (rows === null) return <p className="muted">Loading…</p>;
  if (rows.length === 0) return <p className="muted">No rounds yet.</p>;

  return (
    <div className="table-wrap">
      <table className="stack">
        <thead>
          <tr>
            <th>Time</th>
            <th className="num">Bet</th>
            <th>Result</th>
            <th className="num">Profit</th>
            <th className="num">Nonce</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const profit = BigInt(r.payout) - BigInt(r.bet);
            return (
              <tr key={r.roundId}>
                <td className="first">{new Date(r.createdAt).toLocaleTimeString()}</td>
                <td className="num" data-label="Bet">{formatChips(r.bet)}</td>
                <td data-label="Result">{r.summary ?? r.roll}</td>
                <td className={`num ${r.won ? 'win-text' : 'lose-text'}`} data-label="Profit">
                  {formatSigned(profit)}
                </td>
                <td className="num" data-label="Nonce">{r.fair.nonce}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}