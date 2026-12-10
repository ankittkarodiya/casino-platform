import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { gameName } from '../../lib/labels';
import type { MyRound, MyStats, Paged } from '../../dashTypes';

export default function PlayerDashboardPage() {
  const { user, balance } = useAuth();
  const [stats, setStats] = useState<MyStats | null>(null);
  const [last, setLast] = useState<MyRound | null | undefined>(undefined); // undefined = loading
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<MyStats>('/reports/my-stats'),
      api<Paged<MyRound>>('/reports/my-rounds?limit=1'),
    ])
      .then(([s, r]) => {
        if (cancelled) return;
        setStats(s);
        setLast(r.rows[0] ?? null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const net = stats ? BigInt(stats.net) : 0n;
  const lastProfit = last ? BigInt(last.payout) - BigInt(last.bet) : 0n;

  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h1>{user?.username}</h1>
          <p className="muted">Every round is provably fair, and you can verify it yourself.</p>
          <Link to="/games" className="btn primary hero-cta">
            Browse games
          </Link>
        </div>
        <div className="hero-balance">
          <span className="muted small">Your chips</span>
          <div className="big">{formatChips(balance ?? 0)}</div>
          <span className="muted small">Need more chips? Ask your admin.</span>
        </div>
      </section>

      {error && <div className="msg err">{error}</div>}

      <div className="cols-2 top-gap">
        <div className="card center-col">
          <h2>Last game</h2>
          {last === undefined ? (
            <p className="muted">Loading…</p>
          ) : last === null ? (
            <p className="muted">No games yet. Open the Games page to start.</p>
          ) : (
            <>
              <div
                className={`result-big ${lastProfit > 0n ? 'win-text' : lastProfit < 0n ? 'lose-text' : ''}`}
              >
                {formatSigned(lastProfit)}
              </div>
              <p className="muted">
                {lastProfit > 0n ? 'You won' : lastProfit < 0n ? 'You lost' : 'Stake returned'} on{' '}
                {gameName(last.game)}
                {last.summary ? ` · ${last.summary}` : ''}
              </p>
            </>
          )}
        </div>

        <div className="card">
          <h2>Your stats</h2>
          <ul className="status-list">
            <li><span>Total games</span><strong>{stats ? formatChips(stats.games) : '…'}</strong></li>
            <li><span>Wins</span><strong>{stats ? formatChips(stats.wins) : '…'}</strong></li>
            <li><span>Losses</span><strong>{stats ? formatChips(stats.losses) : '…'}</strong></li>
            {stats && stats.pushes > 0 && (
              <li><span>Stake returned</span><strong>{formatChips(stats.pushes)}</strong></li>
            )}
            <li>
              <span>Net result</span>
              <strong className={net > 0n ? 'win-text' : net < 0n ? 'lose-text' : ''}>
                {stats ? formatSigned(net) : '…'}
              </strong>
            </li>
          </ul>
          <p className="muted small">Counted per game, the same as the History page.</p>
        </div>
      </div>
    </>
  );
}