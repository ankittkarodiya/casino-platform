import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, Maximize, Minimize, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { GAMES } from '../games/registry';
import { formatChips } from '../lib/format';
import { loginPath } from '../lib/portal';
import { useMediaQuery } from '../lib/useMediaQuery';
import GameSidebar, { type Session } from './GameSidebar';

// When a game opens, everything else disappears. On a big screen you get a full-height desk:
// controls, the game, and a side panel with stats, odds and recent results. On a phone: just the game.
export default function GameLayout() {
  const { user, loading, balance } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const wide = useMediaQuery('(min-width: 1100px)');
  const [fullscreen, setFullscreen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  const isPlayer = user?.role === 'player';
  const game = GAMES.find((g) => pathname === `/games/${g.id}`);

  useEffect(() => {
    if (!isPlayer) return;
    document.documentElement.dataset.theme = 'player';
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [isPlayer]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // A new "session" starts each time you open a game: this is the baseline for session profit
  useEffect(() => {
    setSession(null);
  }, [game?.id]);
  useEffect(() => {
    if (session === null && balance !== null) setSession({ balance: BigInt(balance), at: Date.now() });
  }, [balance, session]);

  if (loading) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to={loginPath()} replace />;
  if (user.role !== 'player') return <Navigate to="/" replace />;

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // not supported on this device, ignore
    }
  }

  return (
    <div className="gameshell" data-game={game?.id}>
      <header className="gamebar">
        <button type="button" className="gbtn" onClick={() => navigate('/games')} aria-label="Back to games">
          <ArrowLeft size={18} />
          <span>Games</span>
        </button>

        <div className="gtitle">
          <span>{game?.emoji}</span>
          {game?.name}
        </div>

        <div className="gright">
          <span className="balance">
            <small>Chips</small>
            {balance === null ? '…' : formatChips(balance)}
          </span>
          {!wide && game && (
            <button type="button" className="gbtn" onClick={() => setSheet(true)} aria-label="Stats and history">
              <Activity size={18} />
              <span>Stats</span>
            </button>
          )}
          {document.fullscreenEnabled && (
            <button
              type="button"
              className="gbtn icon"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}
            >
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
          )}
        </div>
      </header>

      <div className="gamedesk">
        <section className="gamemain">
          <Outlet />
        </section>

        {wide && game && (
          <aside className="gameside">
            <GameSidebar key={game.id} gameId={game.id} session={session} />
          </aside>
        )}
      </div>

      {!wide && sheet && game && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-head">
              <strong>
                {game.emoji} {game.name}
              </strong>
              <button type="button" className="gbtn icon" onClick={() => setSheet(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <GameSidebar gameId={game.id} session={session} />
          </div>
        </div>
      )}
    </div>
  );
}