import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatChips, formatSigned, isValidBet } from '../lib/format';
import { HOP_DIFFICULTIES, hopMultiplierX100, type HopDifficulty } from '../lib/gameMath';
import type { HopState } from '../gameTypes';
import BetPanel from './BetPanel';

const MAX = 20;
const LEVELS: { id: HopDifficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

export default function HopPage() {
  const { setBalance } = useAuth();
  const [bet, setBet] = useState('100');
  const [difficulty, setDifficulty] = useState<HopDifficulty>('easy');
  const [game, setGame] = useState<HopState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jump, setJump] = useState(0); // changes on every hop, to replay the jump animation
  const roadRef = useRef<HTMLDivElement>(null);

  const live = game?.status === 'active';
  const level: HopDifficulty = game ? game.difficulty : difficulty;
  const steps = game ? game.steps : 0;
  const ladder = game
    ? game.ladder
    : Array.from({ length: MAX }, (_, i) => hopMultiplierX100(level, i + 1));

  // Pick up a game left unfinished (closed the page, lost connection...)
  useEffect(() => {
    api<HopState | null>('/hop/active')
      .then((g) => {
        if (g) {
          setGame(g);
          setDifficulty(g.difficulty);
        }
      })
      .catch(() => {});
  }, []);

  // Keep the chicken in view as it moves along the road
  useEffect(() => {
    roadRef.current
      ?.querySelector('.lane.current')
      ?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [game?.steps, game?.status]);

  function pickDifficulty(d: HopDifficulty) {
    setDifficulty(d);
    // After a finished game, picking a level clears the old result
    if (game && game.status !== 'active') setGame(null);
  }

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const g = await api<HopState>('/hop/start', {
        method: 'POST',
        body: { bet: Number(bet), difficulty },
      });
      setGame(g);
      if (g.balance) setBalance(g.balance);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function hop() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ safe: boolean; game: HopState }>('/hop/step', { method: 'POST', body: {} });
      setGame(r.game);
      setJump((j) => j + 1);
      if (r.game.balance) setBalance(r.game.balance);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function cashOut() {
    setBusy(true);
    setError(null);
    try {
      const g = await api<HopState>('/hop/cashout', { method: 'POST', body: {} });
      setGame(g);
      if (g.balance) setBalance(g.balance);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const { num, den } = HOP_DIFFICULTIES[level];
  const perHop = Math.round((num / den) * 100);
  const payoutNow = game ? (BigInt(game.bet) * BigInt(game.multiplierX100)) / 100n : 0n;
  const result =
    game && game.status !== 'active' ? BigInt(game.payout ?? '0') - BigInt(game.bet) : null;
  // Chance to still be standing after the NEXT hop, counting from now
  const nextSurvive = perHop;
  const survive10 = (Math.pow(num / den, 10) * 100).toFixed(0);

  return (
    <div className="game-layout">
      <div className="card">
        {live ? (
          <>
            <h2>Game in progress</h2>
            <p className="muted small">
              Bet {formatChips(game.bet)} · {game.difficulty} · next hop is {perHop}% safe
            </p>
            <button className="btn primary block" onClick={hop} disabled={busy}>
              {busy ? 'Hopping…' : 'Hop! 🐔'}
            </button>
            <div className="gap" />
            <button className="btn cashout block" onClick={cashOut} disabled={busy || game.steps < 1}>
              {game.steps < 1 ? 'Hop once to cash out' : `Cash out ${formatChips(payoutNow)}`}
            </button>
          </>
        ) : (
          <>
            <BetPanel bet={bet} onChange={setBet} disabled={busy} />
            <div className="field">
              <label>Difficulty</label>
              <div className="segmented">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    disabled={busy}
                    className={difficulty === l.id ? 'seg on' : 'seg'}
                    onClick={() => pickDifficulty(l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="hint">
                Each hop is {perHop}% safe. Survive 10 hops in a row: about {survive10}%.
              </div>
            </div>
            <button className="btn primary block" onClick={start} disabled={busy || !isValidBet(bet)}>
              {busy ? 'Starting…' : 'Start'}
            </button>
          </>
        )}
        {error && <div className="msg err">{error}</div>}
      </div>

      <div className="card hop-stage">
        <div className="hop-top">
          <div className={`hop-mult ${result === null ? '' : result > 0n ? 'win-text' : 'lose-text'}`}>
            {game ? `${(game.multiplierX100 / 100).toFixed(2)}×` : '1.00×'}
          </div>
          {game === null && <p className="muted small">Pick a bet and a difficulty, then start.</p>}
          {live && (
            <p className="muted small">
              Next hop: {game.nextMultiplierX100 ? `${(game.nextMultiplierX100 / 100).toFixed(2)}×` : 'the far side'}{' '}
              · {nextSurvive}% safe
            </p>
          )}
          {game?.status === 'busted' && (
            <p className="lose-text">
              A car got you on hop {game.steps + 1}. You lost {formatChips(game.bet)}.
            </p>
          )}
          {game?.status === 'cashed' && result !== null && (
            <p className="win-text">
              {game.steps >= MAX ? 'You made it across! ' : 'Cashed out. '}
              {formatSigned(result)}
            </p>
          )}
        </div>

        <div className="road" ref={roadRef}>
          <div className={`lane start ${steps === 0 ? 'current' : ''}`}>
            <span className="lmult">Start</span>
            <span className="lane-mid">
              {steps === 0 && <span key={jump} className="chicken">🐔</span>}
            </span>
          </div>

          {ladder.map((m, i) => {
            const n = i + 1;
            const here = steps === n;
            const hit = game?.status === 'busted' && n === steps + 1;
            const cls = [
              'lane',
              n <= steps ? 'passed' : '',
              live && n === steps + 1 ? 'next' : '',
              hit ? 'hit' : '',
              here ? 'current' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div key={n} className={cls}>
                <span className="lmult">{(m / 100).toFixed(2)}×</span>
                <span className="lane-mid">
                  {here && <span key={jump} className="chicken">🐔</span>}
                  {hit && (
                    <>
                      <span className="car">🚗</span>
                      <span className="boom">💥</span>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {game && (
          <p className="small muted">
            Fingerprint <span className="mono">{game.fair.serverSeedHash.slice(0, 24)}…</span> · nonce{' '}
            {game.fair.nonce}
          </p>
        )}
      </div>
    </div>
  );
}