import ListHeader from '../../components/ListHeader';
import Pager from '../../components/Pager';
import { formatChips, formatSigned } from '../../lib/format';
import { usePaged } from '../../lib/usePaged';
import type { MyCrashBet } from '../../types';

export default function MyCrashBets({ refreshKey }: { refreshKey: number }) {
  const list = usePaged<MyCrashBet>('/crash/my-bets', {}, { limit: 10, refreshKey });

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
        <p className="muted">No crash bets yet.</p>
      ) : (
        <div className="table-wrap">
          <table className="stack">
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
              {list.rows.map((r) => {
                const profit = r.payout === null ? null : BigInt(r.payout) - BigInt(r.bet);
                return (
                  <tr key={r.id}>
                    <td className="first">#{r.roundNumber}</td>
                    <td className="num" data-label="Bet">{formatChips(r.bet)}</td>
                    <td className="num" data-label="Cashed out at">
                      {r.cashoutX100 ? `${(r.cashoutX100 / 100).toFixed(2)}×` : '—'}
                    </td>
                    <td
                      className={`num ${profit === null ? '' : profit > 0n ? 'win-text' : profit < 0n ? 'lose-text' : ''}`}
                      data-label="Result"
                    >
                      {profit === null
                        ? 'in play'
                        : r.status === 'voided'
                          ? 'refunded'
                          : formatSigned(profit)}
                    </td>
                    <td className="num" data-label="Crashed at">
                      {r.crashPoint ? `${(r.crashPoint / 100).toFixed(2)}×` : '—'}
                    </td>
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