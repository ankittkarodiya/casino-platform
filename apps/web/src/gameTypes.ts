// The result of a bet for the newer games. "outcome" holds the full result:
// Limbo: resultX100, targetX100 · Roulette: number, color, multiplier · Slots: symbols, multiplier
export interface PlayResultV2 {
  replayed: boolean;
  roundId: string;
  game: string;
  bet: string;
  payout: string;
  won: boolean;
  roll: string | null;
  summary: string | null;
  outcome: Record<string, unknown>;
  params: Record<string, unknown>;
  fair: { serverSeedHash: string; clientSeed: string; nonce: number };
  balance?: string;
  createdAt: string;
}