import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { api, errorMessage } from '../lib/api';
import { formatChips, isValidBet } from '../lib/format';
import { useNow } from '../lib/useNow';
import type { CrashCashoutResult, CrashPlaceResult } from '../types';
import BetPanel from './BetPanel';
import CrashChart from './crash/CrashChart';
import CrashHistory from './crash/CrashHistory';
import LiveBets from './crash/LiveBets';
import { liveMultiplierX100 } from './crash/math';
import MyCrashBets from './crash/MyCrashBets';
import { useCrashSocket } from './crash/useCrashSocket';

export default function CrashPage() {
  const { user, setBalance, refreshBalance } = useAuth();
  const view = useCrashSocket();
  const now = useNow(view.phase === 'running' || view.phase === 'betting');

  const [bet, setBet] = useState('100');
  const [auto, setAuto] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const myBet = view.bets.find((b) => b.username === user?.username) ?? null;
  const bettingOpen =
    view.phase === 'betting' && view.bettingEndsAt !== null && now < view.bettingEndsAt;

  const autoNum = auto.trim() === '' ? undefined : Number(auto);
  const autoOk =
    autoNum === undefined || (Number.isFinite(autoNum) && autoNum >= 1.01 && autoNum <= 10000);

  const liveX100 = liveMultiplierX100(view.startedAt, now, view.growthPerMs);

  // An auto cash-out happens on the server, so refresh the balance chip when it lands
  const myPayout = myBet?.payout ?? null;
  useEffect(() => {
    if (myPayout !== null) void refreshBalance();
  }, [myPayout, refreshBalance]);

  // After each crash, reload "Your crash bets" (after the server has finished settling)
  const roundId = view.round?.roundId;
  useEffect(() => {
    if (view.phase !== 'crashed') return;
    const t = setTimeout(() => setRefreshKey((k) => k + 1), 1500);
    return () => clearTimeout(t);
  }, [view.phase, roundId]);

  async function placeBet() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<CrashPlaceResult>('/crash/bet', {
        method: 'POST',
        body: { bet: Number(bet), ...(autoNum !== undefined ? { autoCashout: autoNum } : {}) },
      });
      setBalance(r.balance);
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
      const r = await api<CrashCashoutResult>('/crash/cashout', { method: 'POST', body: {} });
      setBalance(r.balance);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const potential = myBet ? (BigInt(myBet.bet) * BigInt(liveX100)) / 100n : 0n;

  return (
    <>
      <h1>🚀 Crash</h1>
      <p className="muted">
        A shared multiplier climbs from 1.00×. Cash out before it crashes. Everyone plays the same round.
      </p>

      {!view.connected && <div className="msg err">Connecting to the live game…</div>}

      <div className="game-layout">
        <div className="card">
          {myBet === null ? (
            <>
              <BetPanel bet={bet} onChange={setBet} disabled={busy} />

              <div className="field">
                <label>Auto cash-out at (optional)</label>
                <input
                  className="input"
                  inputMode="decimal"
                  placeholder="e.g. 2.00"
                  value={auto}
                  disabled={busy}
                  onChange={(e) => setAuto(e.target.value.replace(/[^0-9.]/g, '').slice(0, 8))}
                />
                <div className="hint">
                  The server steps you out at exactly this multiplier (1.01 to 10,000). Leave it empty to cash out by hand.
                </div>
              </div>

              <button
                className="btn primary block"
                onClick={placeBet}
                disabled={busy || !bettingOpen || !isValidBet(bet) || !autoOk}
              >
                {busy ? 'Placing…' : bettingOpen ? 'Place bet' : 'Betting closed'}
              </button>
              {!bettingOpen && view.phase !== 'connecting' && (
                <p className="hint">Wait for the next round to place a bet.</p>
              )}
            </>
          ) : (
            <>
              <h2>Your bet: {formatChips(myBet.bet)}</h2>
              {myBet.payout !== null ? (
                <p className="win-text">
                  Cashed out at {((myBet.cashoutX100 ?? 0) / 100).toFixed(2)}× · +
                  {formatChips(BigInt(myBet.payout) - BigInt(myBet.bet))}
                </p>
              ) : view.phase === 'running' ? (
                <button className="btn cashout block" onClick={cashOut} disabled={busy}>
                  Cash out {(liveX100 / 100).toFixed(2)}× · {formatChips(potential)}
                </button>
              ) : view.phase === 'crashed' ? (
                <p className="lose-text">
                  Crashed at {((view.crashPoint ?? 0) / 100).toFixed(2)}×. You lost {formatChips(myBet.bet)}.
                </p>
              ) : (
                <p className="muted">Bet placed. Waiting for the round to start…</p>
              )}
            </>
          )}
          {error && <div className="msg err">{error}</div>}
        </div>

        <div>
          <div className="card">
            <CrashChart
              phase={view.phase}
              now={now}
              bettingEndsAt={view.bettingEndsAt}
              startedAt={view.startedAt}
              growthPerMs={view.growthPerMs}
              crashPoint={view.crashPoint}
            />
            {view.round && (
              <p className="small muted">
                Round #{view.round.roundNumber} fingerprint:{' '}
                <span className="mono">{view.round.serverSeedHash}</span>
              </p>
            )}
          </div>
          <div className="card">
            <h2>Players this round</h2>
            <LiveBets bets={view.bets} phase={view.phase} me={user?.username} />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Recent crashes</h2>
        <CrashHistory recent={view.recent} />
      </div>

      <div className="card">
        <h2>Your crash bets</h2>
        <MyCrashBets refreshKey={refreshKey} />
      </div>
    </>
  );
}