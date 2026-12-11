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


// A Road Hop game as the server describes it
export interface HopState {
  id: string;
  difficulty: 'easy' | 'medium' | 'hard';
  bet: string;
  steps: number;
  status: 'active' | 'cashed' | 'busted';
  maxSteps: number;
  multiplierX100: number;
  nextMultiplierX100: number | null;
  survivalPct: number;
  ladder: number[];
  payout: string | null;
  fair: { serverSeedHash: string; clientSeed: string; nonce: number };
  balance?: string;
}