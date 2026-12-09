import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Maximize, Minimize } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { GAMES } from '../games/registry';
import { formatChips } from '../lib/format';
import { PUBLIC_LOGIN_PATH } from '../lib/routes';

// When a game opens, everything else disappears: no sidebar, no menus.
// Just a thin bar with a back button and your chips, and the game.
export default function GameLayout() {
  const { user, loading, balance } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [fullscreen, setFullscreen] = useState(false);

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

  if (loading) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to={PUBLIC_LOGIN_PATH} replace />;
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

      <main className="gamebody">
        <Outlet />
      </main>
    </div>
  );
}