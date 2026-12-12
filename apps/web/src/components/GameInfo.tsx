import { SLOT_PAYS } from '../lib/gameMath';

// The odds and payouts for the game on screen, so you can bet knowing what the numbers are
export default function GameInfo({ gameId }: { gameId: string }) {
  return (
    <div className="card">
      <h2>Odds</h2>
      {body(gameId)}
    </div>
  );
}

function body(gameId: string) {
  switch (gameId) {
    case 'crash':
      return (
        <ul className="status-list">
          <li><span>Reach 2×</span><strong>49.5%</strong></li>
          <li><span>Reach 5×</span><strong>19.8%</strong></li>
          <li><span>Reach 10×</span><strong>9.9%</strong></li>
          <li><span>House edge</span><strong>1%</strong></li>
        </ul>
      );
    case 'coinflip':
      return (
        <ul className="status-list">
          <li><span>Win chance</span><strong>49.5%</strong></li>
          <li><span>A win pays</span><strong>1.98×</strong></li>
          <li><span>House edge</span><strong>1%</strong></li>
        </ul>
      );
    case 'dice':
      return (
        <p className="small muted">
          Your win chance is the size of the green zone. A win pays 99 ÷ chance. Under 10 wins 10% of the time
          and pays 9.9×. House edge 1%.
        </p>
      );
    case 'limbo':
      return (
        <ul className="status-list">
          <li><span>Target 2×</span><strong>49.5%</strong></li>
          <li><span>Target 5×</span><strong>19.8%</strong></li>
          <li><span>Target 10×</span><strong>9.9%</strong></li>
          <li><span>House edge</span><strong>1%</strong></li>
        </ul>
      );
    case 'roulette':
      return (
        <ul className="status-list">
          <li><span>Red, black, even, odd, 1–18, 19–36</span><strong>pays 2×</strong></li>
          <li><span>Dozens</span><strong>pays 3×</strong></li>
          <li><span>Single number</span><strong>pays 36×</strong></li>
          <li><span>House edge (one zero)</span><strong>2.70%</strong></li>
        </ul>
      );
    case 'slots':
      return (
        <>
          <ul className="paytable">
            {Object.entries(SLOT_PAYS).map(([symbol, pays]) => (
              <li key={symbol}>
                <span>{symbol} {symbol} {symbol}</span>
                <strong>{pays}×</strong>
              </li>
            ))}
            <li><span>Exactly two 🍒</span><strong>2×</strong></li>
          </ul>
          <p className="small muted">Pays back 99.05% over time. About 1 spin in 4 pays something.</p>
        </>
      );

    default:
      return null;
  }
}