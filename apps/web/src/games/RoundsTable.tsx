import ListHeader from '../components/ListHeader';
import Pager from '../components/Pager';
import { formatChips, formatSigned } from '../lib/format';
import { usePaged } from '../lib/usePaged';
import type { RoundRow } from '../types';

type Row = RoundRow & { summary?: string | null };

export default function RoundsTable({
  game,
  refreshKey,
}: {
  game: string;
  refreshKey: number;
}) {
  // Starts at 10 rounds. The player can switch to 20 or 50.
  const list = usePaged<Row>('/games/history', { game }, { limit: 10, refreshKey });

  if (list.rows === null) return <p className="muted">Loading…</p>;

  return (
    <>
      <ListHeader
        total={list.total}
        loaded={list.loaded}
        limit={list.limit}
        onLimitChange={list.setLimit}
      />

      {list.rows.length === 0 ? (
        <p className="muted">No rounds yet.</p>
      ) : (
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
              {list.rows.map((r) => {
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
      )}

      <Pager offset={list.offset} limit={list.limit} total={list.total} onChange={list.setOffset} />
    </>
  );
}