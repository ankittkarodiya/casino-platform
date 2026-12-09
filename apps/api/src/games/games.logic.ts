import { rollFromHmac } from './fair';

export const OUTCOMES = 10000;

// 99% return to player = 1% house edge
const PAYOUT_NUMERATOR = 9900n;

// What a game returns once the secret numbers have been turned into a result
export interface Settled {
  won: boolean;
  payout: bigint; // total paid back, stake included (0 = lost)
  result: Record<string, unknown>; // stored with the round and shown in history
}

// Gross payout (includes the stake). Example: bet 100 at 50% -> 198.
export function payoutFor(bet: bigint, winningOutcomes: number): bigint {
  return (bet * PAYOUT_NUMERATOR) / BigInt(winningOutcomes);
}

// ---------- Coin flip ----------

export function settleCoinflip(hex: string, bet: bigint, choice: 'heads' | 'tails'): Settled {
  const roll = rollFromHmac(hex);
  const won = choice === 'heads' ? roll < 5000 : roll >= 5000;
  return {
    won,
    payout: won ? payoutFor(bet, 5000) : 0n,
    result: { roll, won, summary: `${roll < 5000 ? 'Heads' : 'Tails'} (${(roll / 100).toFixed(2)})` },
  };
}

// ---------- Dice ----------

export function settleDice(
  hex: string,
  bet: bigint,
  direction: 'under' | 'over',
  target: number,
): Settled {
  const roll = rollFromHmac(hex);
  const threshold = target * 100;
  const won = direction === 'under' ? roll < threshold : roll >= threshold;
  const winningOutcomes = direction === 'under' ? threshold : OUTCOMES - threshold;
  return {
    won,
    payout: won ? payoutFor(bet, winningOutcomes) : 0n,
    result: { roll, won, summary: `${(roll / 100).toFixed(2)} (${direction} ${target})` },
  };
}

// ---------- Limbo ----------

const E52 = 2n ** 52n;

// The drawn multiplier in hundredths (250 = 2.50x). Same formula as the Crash point:
// r is a number between 0 and 1 from the first 52 bits, and multiplier = 0.99 / (1 - r).
export function limboMultiplierX100(hex: string): number {
  const h = BigInt(`0x${hex.slice(0, 13)}`);
  let raw = (99n * E52) / (E52 - h);
  if (raw > 1_000_000n) raw = 1_000_000n;
  if (raw < 100n) raw = 100n;
  return Number(raw);
}

export function settleLimbo(hex: string, bet: bigint, targetX100: number): Settled {
  const resultX100 = limboMultiplierX100(hex);
  const won = resultX100 >= targetX100;
  return {
    won,
    payout: won ? (bet * BigInt(targetX100)) / 100n : 0n,
    result: {
      resultX100,
      targetX100,
      won,
      summary: `${(resultX100 / 100).toFixed(2)}× (target ${(targetX100 / 100).toFixed(2)}×)`,
    },
  };
}

// ---------- Roulette (European, one zero) ----------

export const ROULETTE_KINDS = [
  'red',
  'black',
  'even',
  'odd',
  'low',
  'high',
  'dozen1',
  'dozen2',
  'dozen3',
  'straight',
] as const;
export type RouletteKind = (typeof ROULETTE_KINDS)[number];

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

// A number from 0 to 36, picked from the first 52 bits
export function rouletteNumber(hex: string): number {
  const h = BigInt(`0x${hex.slice(0, 13)}`);
  return Number((h * 37n) >> 52n);
}

export function rouletteColor(n: number): 'green' | 'red' | 'black' {
  return n === 0 ? 'green' : RED_NUMBERS.has(n) ? 'red' : 'black';
}

// How many times the stake comes back if this bet wins (stake included). 0 = lost.
export function rouletteMultiplier(kind: RouletteKind, pick: number | undefined, n: number): number {
  if (n === 0) return kind === 'straight' && pick === 0 ? 36 : 0; // zero loses every outside bet
  switch (kind) {
    case 'red':
      return rouletteColor(n) === 'red' ? 2 : 0;
    case 'black':
      return rouletteColor(n) === 'black' ? 2 : 0;
    case 'even':
      return n % 2 === 0 ? 2 : 0;
    case 'odd':
      return n % 2 === 1 ? 2 : 0;
    case 'low':
      return n <= 18 ? 2 : 0;
    case 'high':
      return n >= 19 ? 2 : 0;
    case 'dozen1':
      return n <= 12 ? 3 : 0;
    case 'dozen2':
      return n >= 13 && n <= 24 ? 3 : 0;
    case 'dozen3':
      return n >= 25 ? 3 : 0;
    case 'straight':
      return n === pick ? 36 : 0;
    default:
      return 0;
  }
}

export function settleRoulette(
  hex: string,
  bet: bigint,
  kind: RouletteKind,
  pick: number | undefined,
): Settled {
  const number = rouletteNumber(hex);
  const color = rouletteColor(number);
  const multiplier = rouletteMultiplier(kind, pick, number);
  return {
    won: multiplier > 0,
    payout: bet * BigInt(multiplier),
    result: { number, color, kind, pick: pick ?? null, multiplier, won: multiplier > 0, summary: `${number} ${color}` },
  };
}

// ---------- Slots ----------

// 32 stops per reel: 10 cherries, 8 lemons, 6 bells, 4 diamonds, 3 clovers, 1 star.
// The web app has the same list in lib/gameMath.ts. Keep them identical.
export const SLOT_STRIP = [
  '🍒', '🍋', '🔔', '🍒', '💎', '🍋', '🍒', '🍀',
  '🍋', '🍒', '🔔', '🍋', '🍒', '⭐', '🍋', '🍒',
  '🔔', '🍒', '💎', '🍋', '🍒', '🔔', '🍀', '🍋',
  '🍒', '💎', '🔔', '🍋', '🍒', '🍀', '💎', '🔔',
];

// Three of a kind pays this many times the bet
export const SLOT_PAYS: Record<string, number> = {
  '🍒': 5,
  '🍋': 9,
  '🔔': 18,
  '💎': 40,
  '🍀': 100,
  '⭐': 500,
};

// Three reel positions (0 to 31 each) from the first 15 bits
export function slotStops(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(0, 4), 16);
  return [n >> 11, (n >> 6) & 31, (n >> 1) & 31];
}

export function slotMultiplier(stops: [number, number, number]): number {
  const symbols = stops.map((i) => SLOT_STRIP[i]);
  if (symbols[0] === symbols[1] && symbols[1] === symbols[2]) return SLOT_PAYS[symbols[0]];
  if (symbols.filter((s) => s === '🍒').length === 2) return 2; // exactly two cherries
  return 0;
}

export function settleSlots(hex: string, bet: bigint): Settled {
  const stops = slotStops(hex);
  const symbols = stops.map((i) => SLOT_STRIP[i]);
  const multiplier = slotMultiplier(stops);
  return {
    won: multiplier > 0,
    payout: bet * BigInt(multiplier),
    result: {
      stops,
      symbols,
      multiplier,
      won: multiplier > 0,
      summary: `${symbols.join(' ')}${multiplier > 0 ? ` ×${multiplier}` : ''}`,
    },
  };
}