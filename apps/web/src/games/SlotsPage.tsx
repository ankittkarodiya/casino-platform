import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatSigned, isValidBet } from '../lib/format';
import { SLOT_PAYS, SLOT_STRIP } from '../lib/gameMath';
import type { PlayResultV2 } from '../gameTypes';
import BetPanel from './BetPanel';
import RoundsTable from './RoundsTable';

const randomSymbol = () => SLOT_STRIP[Math.floor(Math.random() * SLOT_STRIP.length)];

export default function SlotsPage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResultV2 | null>(null);
  const [reels, setReels] = useState<string[]>(['🍒', '🍋', '🔔']);
  const [spinning, setSpinning] = useState<boolean[]>([false, false, false]);
  const [refreshKey, setRefreshKey] = useState(0);

  // All reels blur and spin, then stop one after another on the real symbols
  function spinTo(final: string[]) {
    return new Promise<void>((resolve) => {
      const live = [true, true, true];
      setSpinning([true, true, true]);
      const id = setInterval(() => {
        setReels((prev) => prev.map((s, i) => (live[i] ? randomSymbol() : s)));
      }, 70);

      [0, 1, 2].forEach((i) => {
        setTimeout(() => {
          live[i] = false;
          setReels((prev) => prev.map((s, j) => (j === i ? final[i] : s)));
          setSpinning((prev) => prev.map((v, j) => (j === i ? false : v)));
          if (i === 2) {
            clearInterval(id);
            resolve();
          }
        }, 700 + i * 450);
      });
    });
  }

  async function spin() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await api<PlayResultV2>('/games/slots', {
        method: 'POST',
        body: { bet: Number(bet) },
        idempotencyKey: crypto.randomUUID(),
      });
      await spinTo(r.outcome.symbols as string[]);
      setResult(r);
      if (r.balance) setBalance(r.balance);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
      setSpinning([false, false, false]);
    } finally {
      setBusy(false);
    }
  }

  const profit = result ? BigInt(result.payout) - BigInt(result.bet) : 0n;

  return (
    <>
      <h1>🎰 Slots</h1>
      <p className="muted">Three reels. Match symbols to win. About 99% of every bet comes back over time.</p>

      <div className="game-layout">
        <div className="card">
          <BetPanel bet={bet} onChange={setBet} disabled={busy} />
          <button className="btn primary block" onClick={spin} disabled={busy || !isValidBet(bet)}>
            {busy ? 'Spinning…' : 'Spin'}
          </button>
          {error && <div className="msg err">{error}</div>}

          <h2 className="top-gap">Paytable</h2>
          <ul className="paytable">
            {Object.entries(SLOT_PAYS).map(([symbol, pays]) => (
              <li key={symbol}>
                <span>{symbol} {symbol} {symbol}</span>
                <strong>{pays}×</strong>
              </li>
            ))}
            <li>
              <span>Exactly two 🍒</span>
              <strong>2×</strong>
            </li>
          </ul>
        </div>

        <div className="card center-col">
          <div className={result?.won ? 'reels win' : 'reels'}>
            {reels.map((symbol, i) => (
              <div key={i} className={spinning[i] ? 'reel spinning' : 'reel'}>
                {symbol}
              </div>
            ))}
          </div>
          {result ? (
            <>
              <h2 className={result.won ? 'win-text' : 'lose-text'}>
                {result.won ? `You won ${result.outcome.multiplier}×` : 'No match'} {formatSigned(profit)}
              </h2>
              <p className="muted small">nonce {result.fair.nonce}</p>
            </>
          ) : (
            <p className="muted">{busy ? 'Good luck…' : 'Place a bet and spin.'}</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Your recent spins</h2>
        <RoundsTable game="slots" refreshKey={refreshKey} />
      </div>
    </>
  );
}