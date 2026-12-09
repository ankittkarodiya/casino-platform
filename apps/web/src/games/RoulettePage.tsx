import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatSigned, isValidBet } from '../lib/format';
import { rouletteColor } from '../lib/gameMath';
import type { PlayResultV2 } from '../gameTypes';
import BetPanel from './BetPanel';
import RoundsTable from './RoundsTable';

type Kind =
  | 'red'
  | 'black'
  | 'even'
  | 'odd'
  | 'low'
  | 'high'
  | 'dozen1'
  | 'dozen2'
  | 'dozen3'
  | 'straight';

const OUTSIDE: { kind: Kind; label: string; pays: number; tone?: string }[] = [
  { kind: 'red', label: 'Red', pays: 2, tone: 'redtxt' },
  { kind: 'black', label: 'Black', pays: 2 },
  { kind: 'even', label: 'Even', pays: 2 },
  { kind: 'odd', label: 'Odd', pays: 2 },
  { kind: 'low', label: '1–18', pays: 2 },
  { kind: 'high', label: '19–36', pays: 2 },
  { kind: 'dozen1', label: '1st 12', pays: 3 },
  { kind: 'dozen2', label: '2nd 12', pays: 3 },
  { kind: 'dozen3', label: '3rd 12', pays: 3 },
];

const NUMBERS = Array.from({ length: 36 }, (_, i) => i + 1);

export default function RoulettePage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [kind, setKind] = useState<Kind>('red');
  const [num, setNum] = useState<number | null>(null); // for a straight bet
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlayResultV2 | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const pays = kind === 'straight' ? 36 : (OUTSIDE.find((o) => o.kind === kind)?.pays ?? 2);
  const label =
    kind === 'straight' ? (num === null ? 'a number' : `number ${num}`) : OUTSIDE.find((o) => o.kind === kind)?.label;
  const canPlay = isValidBet(bet) && (kind !== 'straight' || num !== null);

  function pickOutside(k: Kind) {
    setKind(k);
    setNum(null);
  }

  function pickNumber(n: number) {
    setKind('straight');
    setNum(n);
  }

  // The wheel "rolls" through random pockets, then lands on the real one
  function roll(finalN: number) {
    return new Promise<void>((resolve) => {
      let ticks = 0;
      const id = setInterval(() => {
        ticks += 1;
        setShown(Math.floor(Math.random() * 37));
        if (ticks >= 14) {
          clearInterval(id);
          setShown(finalN);
          resolve();
        }
      }, 70);
    });
  }

  async function spin() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await api<PlayResultV2>('/games/roulette', {
        method: 'POST',
        body: { bet: Number(bet), kind, ...(kind === 'straight' ? { number: num } : {}) },
        idempotencyKey: crypto.randomUUID(),
      });
      await roll(r.outcome.number as number);
      setResult(r);
      if (r.balance) setBalance(r.balance);
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(errorMessage(err));
      setShown(null);
    } finally {
      setBusy(false);
    }
  }

  const profit = result ? BigInt(result.payout) - BigInt(result.bet) : 0n;
  const wheelClass = shown === null ? 'idle' : rouletteColor(shown);

  return (
    <>
      <h1>🎡 Roulette</h1>
      <p className="muted">European wheel with a single zero. Outside bets pay 2× or 3×, a single number pays 36×.</p>

      <div className="game-layout">
        <div className="card">
          <BetPanel bet={bet} onChange={setBet} disabled={busy} />

          <div className="field">
            <label>Outside bets</label>
            <div className="outside">
              {OUTSIDE.map((o) => (
                <button
                  key={o.kind}
                  type="button"
                  disabled={busy}
                  className={`${kind === o.kind ? 'seg on' : 'seg'} ${o.tone ?? ''}`}
                  onClick={() => pickOutside(o.kind)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Or one number (pays 36×)</label>
            <div className="rgrid">
              <button
                type="button"
                disabled={busy}
                className={`rcell green ${kind === 'straight' && num === 0 ? 'on' : ''}`}
                onClick={() => pickNumber(0)}
              >
                0
              </button>
              {NUMBERS.map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={busy}
                  className={`rcell ${rouletteColor(n)} ${kind === 'straight' && num === n ? 'on' : ''}`}
                  onClick={() => pickNumber(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <p className="hint">
            Your bet: <strong>{label}</strong> · pays {pays}×
          </p>
          <button className="btn primary block" onClick={spin} disabled={busy || !canPlay}>
            {busy ? 'Spinning…' : 'Spin'}
          </button>
          {error && <div className="msg err">{error}</div>}
        </div>

        <div className="card center-col">
          <div className={`rwheel ${wheelClass}`}>{shown === null ? '?' : shown}</div>
          {result ? (
            <>
              <h2 className={result.won ? 'win-text' : 'lose-text'}>
                {result.won ? 'You won' : 'You lost'} {formatSigned(profit)}
              </h2>
              <p className="muted small">
                {String(result.outcome.number)} {String(result.outcome.color)} · nonce {result.fair.nonce}
              </p>
            </>
          ) : (
            <p className="muted">{busy ? 'No more bets…' : 'Place a bet and spin.'}</p>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Your recent spins</h2>
        <RoundsTable game="roulette" refreshKey={refreshKey} />
      </div>
    </>
  );
}