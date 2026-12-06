import type { ComponentType } from 'react';
import CoinFlipPage from './CoinFlipPage';
import CrashPage from './CrashPage';
import DicePage from './DicePage';

export interface GameDef {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  // No component = shown in the lobby as "Coming soon"
  component?: ComponentType;
}

// To add a game: build its page, then add one line here. The lobby and the
// route (/games/<id>) appear automatically.
export const GAMES: GameDef[] = [
  { id: 'crash', name: 'Crash', tagline: 'Cash out before it crashes', emoji: '🚀', component: CrashPage },
  { id: 'coinflip', name: 'Coin Flip', tagline: 'Heads or tails, pays 1.98×', emoji: '🪙', component: CoinFlipPage },
  { id: 'dice', name: 'Dice', tagline: 'Choose your own odds', emoji: '🎲', component: DicePage },
  { id: 'blackjack', name: 'Blackjack', tagline: 'Beat the dealer to 21', emoji: '🃏' },
  { id: 'roulette', name: 'Roulette', tagline: 'Red, black or a lucky number', emoji: '🎡' },
  { id: 'mines', name: 'Mines', tagline: 'Find gems, avoid the mines', emoji: '💎' },
  { id: 'plinko', name: 'Plinko', tagline: 'Drop the ball, chase the multiplier', emoji: '🔮' },
];