// The same maths as the server, so your browser can recompute any result.
// SLOT_STRIP and the formulas must match apps/api/src/games/games.logic.ts exactly.

export const SLOT_STRIP = [
  '🍒', '🍋', '🔔', '🍒', '💎', '🍋', '🍒', '🍀',
  '🍋', '🍒', '🔔', '🍋', '🍒', '⭐', '🍋', '🍒',
  '🔔', '🍒', '💎', '🍋', '🍒', '🔔', '🍀', '🍋',
  '🍒', '💎', '🔔', '🍋', '🍒', '🍀', '💎', '🔔',
];

export const SLOT_PAYS: Record<string, number> = {
  '🍒': 5,
  '🍋': 9,
  '🔔': 18,
  '💎': 40,
  '🍀': 100,
  '⭐': 500,
};

const RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function rouletteColor(n: number): 'green' | 'red' | 'black' {
  return n === 0 ? 'green' : RED_NUMBERS.has(n) ? 'red' : 'black';
}

// Limbo: the drawn multiplier in hundredths, from the first 52 bits of the HMAC
export function limboFromHex(hex: string): number {
  const E = 2n ** 52n;
  const h = BigInt(`0x${hex.slice(0, 13)}`);
  let raw = (99n * E) / (E - h);
  if (raw > 1_000_000n) raw = 1_000_000n;
  if (raw < 100n) raw = 100n;
  return Number(raw);
}

// Roulette: a pocket from 0 to 36
export function rouletteFromHex(hex: string): number {
  const h = BigInt(`0x${hex.slice(0, 13)}`);
  return Number((h * 37n) >> 52n);
}

// Slots: the three reel symbols
export function slotsFromHex(hex: string): string[] {
  const n = parseInt(hex.slice(0, 4), 16);
  return [n >> 11, (n >> 6) & 31, (n >> 1) & 31].map((i) => SLOT_STRIP[i]);
}