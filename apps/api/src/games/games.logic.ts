// A roll is a whole number from 0 to 9999 (shown to players as 0.00 to 99.99)
export const OUTCOMES = 10000;

// 99% return to player = 1% house edge
const PAYOUT_NUMERATOR = 9900n;

export interface Resolution {
  won: boolean;
  winningOutcomes: number; // how many of the 10,000 rolls would have won
}

export function resolveCoinflip(
  choice: 'heads' | 'tails',
  roll: number,
): Resolution {
  const won = choice === 'heads' ? roll < 5000 : roll >= 5000;
  return { won, winningOutcomes: 5000 };
}

export function resolveDice(
  direction: 'under' | 'over',
  target: number,
  roll: number,
): Resolution {
  const threshold = target * 100;
  const won = direction === 'under' ? roll < threshold : roll >= threshold;
  const winningOutcomes =
    direction === 'under' ? threshold : OUTCOMES - threshold;
  return { won, winningOutcomes };
}

// Gross payout (includes the stake). Example: bet 100 at 50% -> 198.
export function payoutFor(bet: bigint, winningOutcomes: number): bigint {
  return (bet * PAYOUT_NUMERATOR) / BigInt(winningOutcomes);
}