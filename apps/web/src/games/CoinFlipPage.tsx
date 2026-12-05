import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatSigned, isValidBet } from '../lib/format';
import type { PlayResult } from '../types';
import BetPanel from './BetPanel';
import RoundsTable from './RoundsTable';

export default function CoinFlipPage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [choice, setChoice] = useState<'heads' | 'tails'>('heads');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResult | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  async function play() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<PlayResult>('/games/coinflip', {
        method: 'POST',
        body: { bet: Number(bet), choice },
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

  const side = result ? (Number(result.roll) < 50 ? 'Heads' : 'Tails') : null;
  const profit = result ? BigInt(result.payout) - BigInt(result.bet) : 0n;

  return (
    <>
      <h1>🪙 Coin Flip</h1>
      <p className="muted">Pick a side. A win pays 1.98× your bet (1% house edge).</p>

      <div className="game-layout">
        <div className="card">
          <BetPanel bet={bet} onChange={setBet} disabled={busy} />

          <div className="field">
            <label>Your pick</label>
            <div className="segmented">
              {(['heads', 'tails'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={choice === c ? 'seg on' : 'seg'}
                  disabled={busy}
                  onClick={() => setChoice(c)}
                >
                  {c === 'heads' ? 'Heads' : 'Tails'}
                </button>
              ))}
            </div>
          </div>

          <button
            className="btn primary block"
            onClick={play}
            disabled={busy || !isValidBet(bet)}
          >
            {busy ? 'Flipping…' : 'Flip'}
          </button>
          {error && <div className="msg err">{error}</div>}
        </div>

        <div className="card center-col">
          {result && side ? (
            <>
              <div key={result.roundId} className={`coin ${result.won ? 'win' : 'lose'}`}>
                {side[0]}
              </div>
              <h2 className={result.won ? 'win-text' : 'lose-text'}>
                {result.won ? 'You won' : 'You lost'} {formatSigned(profit)}
              </h2>
              <p className="muted small">
                Landed on {side} · roll {result.roll} · nonce {result.fair.nonce}
              </p>
            </>
          ) : (
            <p className="muted">Place a bet to flip.</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Your recent flips</h2>
        <RoundsTable game="coinflip" refreshKey={refreshKey} />
      </div>
    </>
  );
}