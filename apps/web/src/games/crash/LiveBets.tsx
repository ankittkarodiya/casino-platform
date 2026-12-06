import { formatChips, formatSigned } from '../../lib/format';
import type { CrashBetView, CrashPhase } from '../../types';

interface Props {
  bets: CrashBetView[];
  phase: CrashPhase;
  me: string | undefined;
}

export default function LiveBets({ bets, phase, me }: Props) {
  if (bets.length === 0) return <p className="muted">No bets yet in this round.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th className="num">Bet</th>
            <th className="num">Status</th>
          </tr>
        </thead>
        <tbody>
          {bets.map((b) => {
            const cashed = b.payout !== null && b.cashoutX100 !== null;
            return (
              <tr key={b.username}>
                <td>
                  {b.username}
                  {b.username === me && <span className="tag live"> you</span>}
                </td>
                <td className="num">{formatChips(b.bet)}</td>
                <td className="num">
                  {cashed ? (
                    <span className="win-text">
                      {(b.cashoutX100! / 100).toFixed(2)}× {formatSigned(BigInt(b.payout!) - BigInt(b.bet))}
                    </span>
                  ) : phase === 'crashed' ? (
                    <span className="lose-text">lost</span>
                  ) : (
                    <span className="muted">in</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}