import { Link } from 'react-router-dom';
import { GAMES, type GameDef } from '../games/registry';
import GameArt from './GameArt';

function Cover({ game, label }: { game: GameDef; label: string }) {
  return (
    <>
      <GameArt id={game.id} />
      <div className="gshade" />
      <div className="ginfo">
        <h3>{game.name}</h3>
        <p>{game.tagline}</p>
        <span className="gtag">{label}</span>
      </div>
    </>
  );
}

// Game cards: the artwork covers the whole card. Upcoming games are dimmed.
export default function GameTiles({ show = 'all' }: { show?: 'all' | 'live' | 'soon' }) {
  const live = GAMES.filter((g) => g.component);
  const soon = GAMES.filter((g) => !g.component);

  return (
    <>
      {show !== 'soon' && (
        <>
          <h2 className="lobby-title">Play now</h2>
          <div className="gcards">
            {live.map((g) => (
              <Link key={g.id} to={`/games/${g.id}`} className="gcard">
                <Cover game={g} label="Play now" />
              </Link>
            ))}
          </div>
        </>
      )}

      {show !== 'live' && soon.length > 0 && (
        <>
          <h2 className="lobby-title">Coming soon</h2>
          <div className="gcards">
            {soon.map((g) => (
              <div key={g.id} className="gcard soon">
                <Cover game={g} label="Coming soon" />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}