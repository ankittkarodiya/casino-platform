import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { api, errorMessage } from '../../lib/api';
import { formatChips, formatSigned } from '../../lib/format';
import { gameName } from '../../lib/labels';
import type { ActivityRow, MyStats, Paged } from '../../dashTypes';

export default function PlayerDashboardPage() {
  const { user, balance } = useAuth();
  const [stats, setStats] = useState<MyStats | null>(null);
  const [recent, setRecent] = useState<ActivityRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api<MyStats>('/reports/my-stats'),
      api<Paged<ActivityRow>>('/reports/my-activity?limit=6'),
    ])
      .then(([s, a]) => {
        if (cancelled) return;
        setStats(s);
        setRecent(a.rows);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // The newest bet or win tells us how the last round went
  const last = recent?.find((r) => r.type === 'win' || r.type === 'bet');
  const net = stats ? BigInt(stats.net) : 0n;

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
          <h2>Last result</h2>
          {!last ? (
            <p className="muted">No games yet. Open the Games page to start.</p>
          ) : last.type === 'win' ? (
            <>
              <div className="result-big win-text">+{formatChips(last.amount)}</div>
              <p className="muted">You won a payout on {gameName(last.game)}</p>
            </>
          ) : (
            <>
              <div className="result-big lose-text">{formatSigned(BigInt(last.amount))}</div>
              <p className="muted">You lost this round of {gameName(last.game)}</p>
            </>
          )}
        </div>

        <div className="card">
          <h2>Your stats</h2>
          <ul className="status-list">
            <li><span>Total games</span><strong>{stats ? formatChips(stats.games) : '…'}</strong></li>
            <li><span>Wins</span><strong>{stats ? formatChips(stats.wins) : '…'}</strong></li>
            <li><span>Losses</span><strong>{stats ? formatChips(stats.losses) : '…'}</strong></li>
            <li>
              <span>Net result</span>
              <strong className={net > 0n ? 'win-text' : net < 0n ? 'lose-text' : ''}>
                {stats ? formatSigned(net) : '…'}
              </strong>
            </li>
          </ul>
        </div>
      </div>
    </>
  );
}