import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import { GAMES } from '../games/registry';

export default function LobbyPage() {
  const live = GAMES.filter((g) => g.component);
  const soon = GAMES.filter((g) => !g.component);

  return (
    <>
      <PageHeader title="Games" subtitle="Every round is provably fair, and you can verify it yourself." />

      <h2 className="lobby-title">Play now</h2>
      <div className="grid">
        {live.map((g) => (
          <Link key={g.id} to={`/games/${g.id}`} className="card game" data-game={g.id}>
            <div className="emoji">{g.emoji}</div>
            <h3>{g.name}</h3>
            <p className="muted small">{g.tagline}</p>
            <span className="tag live">Play now</span>
          </Link>
        ))}
      </div>

      <h2 className="lobby-title">Coming soon</h2>
      <div className="grid">
        {soon.map((g) => (
          <div key={g.id} className="card game soon" data-game={g.id}>
            <div className="emoji">{g.emoji}</div>
            <h3>{g.name}</h3>
            <p className="muted small">{g.tagline}</p>
            <span className="tag">Coming soon</span>
          </div>
        ))}
      </div>
    </>
  );
}