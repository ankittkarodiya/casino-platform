import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import type { MyCrashBet } from '../../types';

export default function MyCrashBets({ refreshKey }: { refreshKey: number }) {
  const [rows, setRows] = useState<MyCrashBet[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<MyCrashBet[]>('/crash/my-bets')
      .then((r) => {
        if (!cancelled) setRows(r);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  if (rows === null) return <p className="muted">Loading…</p>;
  if (rows.length === 0) return <p className="muted">No crash bets yet.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Round</th>
            <th className="num">Bet</th>
            <th className="num">Cashed out at</th>
            <th className="num">Result</th>
            <th className="num">Crashed at</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const profit = r.payout === null ? null : BigInt(r.payout) - BigInt(r.bet);
            return (
              <tr key={r.id}>
                <td>#{r.roundNumber}</td>
                <td className="num">{formatChips(r.bet)}</td>
                <td className="num">{r.cashoutX100 ? `${(r.cashoutX100 / 100).toFixed(2)}×` : '—'}</td>
                <td
                  className={`num ${profit === null ? '' : profit > 0n ? 'win-text' : profit < 0n ? 'lose-text' : ''}`}
                >
                  {profit === null
                    ? 'in play'
                    : r.status === 'voided'
                      ? 'refunded'
                      : formatSigned(profit)}
                </td>
                <td className="num">{r.crashPoint ? `${(r.crashPoint / 100).toFixed(2)}×` : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}