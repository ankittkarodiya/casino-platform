import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { GAMES } from '../games/registry';

export default function LobbyPage() {
  const { user } = useAuth();

  return (
    <>
      <h1>Welcome, {user?.username}</h1>
      <p className="muted">Pick a game. Every round is provably fair, and you can verify it yourself.</p>

      <div className="grid">
        {GAMES.map((g) =>
          g.component ? (
            <Link key={g.id} to={`/games/${g.id}`} className="card game">
              <div className="emoji">{g.emoji}</div>
              <h3>{g.name}</h3>
              <p className="muted small">{g.tagline}</p>
              <span className="tag live">Play now</span>
            </Link>
          ) : (
            <div key={g.id} className="card game soon">
              <div className="emoji">{g.emoji}</div>
              <h3>{g.name}</h3>
              <p className="muted small">{g.tagline}</p>
              <span className="tag">Coming soon</span>
            </div>
          ),
        )}
      </div>
    </>
  );
}