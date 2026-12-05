import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatChips, formatSigned, isValidBet } from '../lib/format';
import type { PlayResult } from '../types';
import BetPanel from './BetPanel';
import RoundsTable from './RoundsTable';

export default function DicePage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [direction, setDirection] = useState<'under' | 'over'>('under');
  const [target, setTarget] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResult | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  // Same maths as the server: out of 10,000 possible rolls, how many win?
  const chance = direction === 'under' ? target : 100 - target;
  const multiplier = (99 / chance).toFixed(4);
  const winPays = isValidBet(bet)
    ? (BigInt(bet) * 9900n) / BigInt(chance * 100)
    : 0n;

  async function play() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<PlayResult>('/games/dice', {
        method: 'POST',
        body: { bet: Number(bet), direction, target },
        idempotencyKey: crypto.randomUUID(),
      });
      setResult(r);
      if (r.balance) setBalance(r.balance);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const profit = result ? BigInt(result.payout) - BigInt(result.bet) : 0n;

  return (
    <>
      <h1>🎲 Dice</h1>
      <p className="muted">Choose your odds. Lower chance means a bigger payout.</p>

      <div className="game-layout">
        <div className="card">
          <BetPanel bet={bet} onChange={setBet} disabled={busy} />

          <div className="field">
            <label>Roll</label>
            <div className="segmented">
              {(['under', 'over'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={direction === d ? 'seg on' : 'seg'}
                  disabled={busy}
                  onClick={() => setDirection(d)}
                >
                  {d === 'under' ? 'Under' : 'Over'}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Target: {target}</label>
            <input
              className="slider"
              type="range"
              min={2}
              max={98}
              value={target}
              disabled={busy}
              onChange={(e) => setTarget(Number(e.target.value))}
            />
          </div>

          <div className="stats">
            <div><span className="muted small">Win chance</span><strong>{chance}%</strong></div>
            <div><span className="muted small">Multiplier</span><strong>{multiplier}×</strong></div>
            <div><span className="muted small">A win pays</span><strong>{formatChips(winPays)}</strong></div>
          </div>

          <button
            className="btn primary block"
            onClick={play}
            disabled={busy || !isValidBet(bet)}
          >
            {busy ? 'Rolling…' : 'Roll dice'}
          </button>
          {error && <div className="msg err">{error}</div>}
        </div>

        <div className="card center-col">
          <div className="bar">
            <div
              className="bar-win"
              style={{
                left: direction === 'under' ? '0%' : `${target}%`,
                width: `${chance}%`,
              }}
            />
            {result && (
              <div className="bar-marker" style={{ left: `${result.roll}%` }}>
                <span>{result.roll}</span>
              </div>
            )}
          </div>
          <p className="muted small">The green zone wins. Rolls go from 0.00 to 99.99.</p>

          {result ? (
            <>
              <h2 className={result.won ? 'win-text' : 'lose-text'}>
                Rolled {result.roll}: {result.won ? 'You won' : 'You lost'} {formatSigned(profit)}
              </h2>
              <p className="muted small">nonce {result.fair.nonce}</p>
            </>
          ) : (
            <p className="muted">Place a bet to roll.</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Your recent rolls</h2>
        <RoundsTable game="dice" refreshKey={refreshKey} />
      </div>
    </>
  );
}