import { createHmac } from 'node:crypto';

export const MAX_STEPS = 20;

// The chance that ONE hop is safe is num / den
export const DIFFICULTIES = {
  easy: { num: 24, den: 25 }, // 96%
  medium: { num: 17, den: 20 }, // 85%
  hard: { num: 3, den: 4 }, // 75%
} as const;

export type Difficulty = keyof typeof DIFFICULTIES;

// Multiplier after `steps` safe hops, in hundredths (250 = 2.50x).
// It is 0.99 divided by the chance of surviving that many hops, so every strategy pays back 99%.
export function multiplierX100(difficulty: Difficulty, steps: number): number {
  if (steps <= 0) return 100;
  const { num, den } = DIFFICULTIES[difficulty];
  const k = BigInt(steps);
  return Number((99n * BigInt(den) ** k) / BigInt(num) ** k);
}

export function ladder(difficulty: Difficulty): number[] {
  return Array.from({ length: MAX_STEPS }, (_, i) => multiplierX100(difficulty, i + 1));
}

// Is there a car on this lane? Decided by the sealed seed, one draw per hop:
// HMAC(serverSeed, "clientSeed:nonce:hop"). You can recompute it after the seed is revealed.
export function isHazard(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
  step: number,
  difficulty: Difficulty,
): boolean {
  const hex = createHmac('sha256', serverSeed).update(`${clientSeed}:${nonce}:${step}`).digest('hex');
  const h = BigInt(`0x${hex.slice(0, 13)}`); // 52 bits
  const { num, den } = DIFFICULTIES[difficulty];
  return (h * BigInt(den)) >> 52n >= BigInt(num);
}