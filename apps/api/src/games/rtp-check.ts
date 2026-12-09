// Checks the long-run payback of the new games.
// Run: pnpm --filter api exec tsx src/games/rtp-check.ts
import { randomBytes } from 'crypto';
import {
  ROULETTE_KINDS,
  limboMultiplierX100,
  rouletteMultiplier,
  slotMultiplier,
} from './games.logic';

// Slots: try every one of the 32 x 32 x 32 reel combinations
let slotTotal = 0;
for (let a = 0; a < 32; a++) {
  for (let b = 0; b < 32; b++) {
    for (let c = 0; c < 32; c++) slotTotal += slotMultiplier([a, b, c]);
  }
}
console.log(`Slots   returns ${((slotTotal / 32768) * 100).toFixed(3)}% of every bet (all 32,768 combinations)`);

// Roulette: every bet type against every one of the 37 numbers
for (const kind of ROULETTE_KINDS) {
  const picks = kind === 'straight' ? Array.from({ length: 37 }, (_, i) => i) : [undefined];
  let total = 0;
  let count = 0;
  for (const pick of picks) {
    for (let n = 0; n <= 36; n++) {
      total += rouletteMultiplier(kind, pick, n);
      count++;
    }
  }
  console.log(`Roulette ${kind.padEnd(8)} returns ${((total / count) * 100).toFixed(3)}%`);
}

// Limbo: 2,000,000 random draws aiming for 2.00x (expect about 99%)
const TARGET = 200;
const DRAWS = 2_000_000;
let paid = 0;
for (let i = 0; i < DRAWS; i++) {
  const hex = randomBytes(7).toString('hex');
  if (limboMultiplierX100(hex) >= TARGET) paid += TARGET / 100;
}
console.log(`Limbo   returns about ${((paid / DRAWS) * 100).toFixed(2)}% at a 2.00x target (${DRAWS.toLocaleString()} random draws)`);