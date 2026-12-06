import { createHash, createHmac, randomBytes } from 'crypto';

export const BETTING_MS = 8000; // how long bets stay open
export const COOLDOWN_MS = 4000; // pause after a crash
export const GROWTH_PER_MS = 0.0001; // multiplier = e^(0.0001 * ms). 2.00x at about 6.9s
export const MAX_CRASH_X100 = 1_000_000; // cap at 10,000x

const E = 2n ** 52n;

export const newSeed = (): string => randomBytes(32).toString('hex');

export const hashSeed = (seed: string): string =>
  createHash('sha256').update(seed).digest('hex');

// Crash point in hundredths (250 = 2.50x). Integer maths only, so anyone can reproduce it.
// r = h / 2^52 is a number between 0 and 1, and crash = 0.99 / (1 - r).
// About 1% of rounds come out below 1.00x and are raised to 1.00x (instant crash).
export function crashPointFromSeed(seed: string): number {
  const hex = createHmac('sha256', seed).update('crash').digest('hex');
  const h = BigInt(`0x${hex.slice(0, 13)}`); // 13 hex characters = 52 bits
  let raw = (99n * E) / (E - h);
  if (raw > BigInt(MAX_CRASH_X100)) raw = BigInt(MAX_CRASH_X100);
  if (raw < 100n) raw = 100n;
  return Number(raw);
}

// The elevator's floor number after this many milliseconds, in hundredths
export const multiplierAt = (elapsedMs: number): number =>
  Math.floor(100 * Math.exp(GROWTH_PER_MS * elapsedMs));

// How many milliseconds until the elevator reaches a given floor
export const timeForMultiplier = (x100: number): number =>
  Math.log(x100 / 100) / GROWTH_PER_MS;