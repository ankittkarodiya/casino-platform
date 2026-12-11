import type { ComponentType } from 'react';
import CoinFlipPage from './CoinFlipPage';
import CrashPage from './CrashPage';
import DicePage from './DicePage';
import LimboPage from './LimboPage';
import RoulettePage from './RoulettePage';
import SlotsPage from './SlotsPage';
import HopPage from './HopPage';

export interface GameDef {
  id: string;
  name: string;
  tagline: string;
  emoji: string;
  // No component = shown as "Coming soon"
  component?: ComponentType;
}

// To add a game: build its page, import it here and set `component`.
// The lobby tile, the dashboard tile and the route (/games/<id>) appear automatically.
export const GAMES: GameDef[] = [
  { id: 'crash', name: 'Crash', tagline: 'Cash out before it crashes', emoji: '🚀', component: CrashPage },
  { id: 'hop', name: 'Road Hop', tagline: 'Hop the road, cash out in time', emoji: '🐔', component: HopPage },
  { id: 'coinflip', name: 'Coin Flip', tagline: 'Heads or tails, pays 1.98×', emoji: '🪙', component: CoinFlipPage },
  { id: 'dice', name: 'Dice', tagline: 'Choose your own odds', emoji: '🎲', component: DicePage },
  { id: 'limbo', name: 'Limbo', tagline: 'Pick a multiplier, beat the odds', emoji: '🎯', component: LimboPage },
  { id: 'roulette', name: 'Roulette', tagline: 'Red, black or a lucky number', emoji: '🎡', component: RoulettePage },
  { id: 'slots', name: 'Slots', tagline: 'Three reels, one big win', emoji: '🎰', component: SlotsPage },
  { id: 'mines', name: 'Mines', tagline: 'Find gems, avoid the mines', emoji: '💎' },
  { id: 'blackjack', name: 'Blackjack', tagline: 'Beat the dealer to 21', emoji: '🃏' },
  { id: 'plinko', name: 'Plinko', tagline: 'Drop the ball, chase the multiplier', emoji: '🔮' },
];