// The floor number the elevator is on right now, in hundredths (250 = 2.50x).
// The server sends the start time and growth rate, and every browser works this out itself.
export function liveMultiplierX100(
  startedAt: number | null,
  now: number,
  growthPerMs: number,
): number {
  if (startedAt === null) return 100;
  const elapsed = Math.max(0, now - startedAt);
  return Math.max(100, Math.floor(100 * Math.exp(growthPerMs * elapsed)));
}