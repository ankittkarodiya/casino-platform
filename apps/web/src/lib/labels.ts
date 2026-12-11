export const GAME_NAMES: Record<string, string> = {
  coinflip: 'Coin Flip',
  dice: 'Dice',
  crash: 'Crash',
  limbo: 'Limbo',
  roulette: 'Roulette',
  slots: 'Slots',
  hop: 'Road Hop',
};

export function gameName(game: string | null): string {
  return game ? (GAME_NAMES[game] ?? game) : '—';
}

const TX_LABELS: Record<string, string> = {
  mint: 'Credits minted',
  transfer: 'Credit transfer',
  bet: 'Bet',
  win: 'Win',
  refund: 'Refund',
  adjustment: 'Adjustment',
};

export function txLabel(type: string): string {
  return TX_LABELS[type] ?? type;
}

// For a player's own wallet history, the sign tells us which way credits moved
export function activityLabel(type: string, amount: string): string {
  if (type === 'transfer') return amount.startsWith('-') ? 'Credits returned' : 'Credits received';
  return txLabel(type);
}