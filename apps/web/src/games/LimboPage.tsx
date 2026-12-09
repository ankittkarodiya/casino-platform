import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatChips, formatSigned, isValidBet } from '../lib/format';
import type { PlayResultV2 } from '../gameTypes';
import BetPanel from './BetPanel';
import RoundsTable from './RoundsTable';

const QUICK = ['1.50', '2.00', '5.00', '10.00', '100.00'];

export default function LimboPage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [target, setTarget] = useState('2.00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResultV2 | null>(null);
  const [display, setDisplay] = useState<number | null>(null); // multiplier shown, in hundredths
  const [refreshKey, setRefreshKey] = useState(0);

  const targetNum = Number(target);
  const targetOk = /^\d+(\.\d{1,2})?$/.test(target) && targetNum >= 1.1 && targetNum <= 1000;
  const chance = targetOk ? (99 / targetNum).toFixed(2) : '—';
  const winPays =
    targetOk && isValidBet(bet)
      ? (BigInt(bet) * BigInt(Math.round(targetNum * 100))) / 100n
      : 0n;

  // Count the number up quickly, then settle on the real result
  function animateTo(finalX100: number) {
    return new Promise<void>((resolve) => {
      const start = performance.now();
      const duration = 700;
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        setDisplay(Math.round(100 + (finalX100 - 100) * eased));
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  async function play() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await api<PlayResultV2>('/games/limbo', {
        method: 'POST',
        body: { bet: Number(bet), target: targetNum },
        idempotencyKey: crypto.randomUUID(),
      });
      await animateTo(r.outcome.resultX100 as number);
      setResult(r);
      if (r.balance) setBalance(r.balance);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
      setDisplay(null);
    } finally {
      setBusy(false);
    }
  }

  const profit = result ? BigInt(result.payout) - BigInt(result.bet) : 0n;

  return (
    <>
      <h1>🎯 Limbo</h1>
      <p className="muted">
        Pick a target multiplier. If the game draws that number or higher, you win your bet times your target.
      </p>

      <div className="game-layout">
        <div className="card">
          <BetPanel bet={bet} onChange={setBet} disabled={busy} />

          <div className="field">
            <label>Target multiplier</label>
            <input
              className="input"
              inputMode="decimal"
              value={target}
              disabled={busy}
              onChange={(e) => setTarget(e.target.value.replace(/[^0-9.]/g, '').slice(0, 8))}
            />
            <div className="row">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="btn small ghost"
                  disabled={busy}
                  onClick={() => setTarget(q)}
                >
                  {Number(q)}×
                </button>
              ))}
            </div>
            <div className="hint">Between 1.10× and 1000×, up to two decimals.</div>
          </div>

          <div className="stats">
            <div><span className="muted small">Win chance</span><strong>{chance}%</strong></div>
            <div><span className="muted small">Multiplier</span><strong>{targetOk ? `${targetNum.toFixed(2)}×` : '—'}</strong></div>
            <div><span className="muted small">A win pays</span><strong>{formatChips(winPays)}</strong></div>
          </div>

          <button
            className="btn primary block"
            onClick={play}
            disabled={busy || !isValidBet(bet) || !targetOk}
          >
            {busy ? 'Drawing…' : 'Play'}
          </button>
          {error && <div className="msg err">{error}</div>}
        </div>

        <div className="card center-col">
          <div className={`limbo-big ${result ? (result.won ? 'win' : 'lose') : ''}`}>
            {display === null ? '—' : `${(display / 100).toFixed(2)}×`}
          </div>
          {result ? (
            <>
              <h2 className={result.won ? 'win-text' : 'lose-text'}>
                {result.won ? 'You won' : 'You lost'} {formatSigned(profit)}
              </h2>
              <p className="muted small">
                Target {((result.outcome.targetX100 as number) / 100).toFixed(2)}× · nonce {result.fair.nonce}
              </p>
            </>
          ) : (
            <p className="muted">{busy ? 'Drawing…' : 'Place a bet to draw a multiplier.'}</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Your recent rounds</h2>
        <RoundsTable game="limbo" refreshKey={refreshKey} />
      </div>
    </>
  );
}