export type Role = 'superadmin' | 'admin' | 'player';

export interface User {
  id: string;
  username: string;
  role: Role;
}

export interface ManagedUser {
  id: string;
  username: string;
  role: Role;
  status: 'active' | 'suspended';
  parentId: string | null;
  createdAt: string;
  balance: string;
}

export interface FairSeed {
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
}

export interface RevealedSeed {
  id: string;
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  betsPlayed: number;
  revealedAt: string;
}

export interface RotateResult {
  revealed: {
    serverSeed: string;
    serverSeedHash: string;
    clientSeed: string;
    betsPlayed: number;
  };
  active: FairSeed;
}

export interface PlayResult {
  replayed: boolean;
  roundId: string;
  game: string;
  bet: string;
  payout: string;
  won: boolean;
  roll: string;
  params: Record<string, unknown>;
  fair: { serverSeedHash: string; clientSeed: string; nonce: number };
  balance?: string;
  createdAt: string;
}

export interface RoundRow {
  roundId: string;
  game: string;
  bet: string;
  payout: string;
  won: boolean;
  roll: string;
  params: Record<string, unknown>;
  fair: {
    serverSeedHash: string;
    clientSeed: string;
    nonce: number;
    serverSeed: string | null;
  };
  createdAt: string;
}

export interface IntegrityResult {
  ok: boolean;
  sumOfAllWalletBalances: string;
  sumOfAllLedgerEntries: string;
  walletsWhereBalanceDiffersFromEntries: number;
}

// ---------- Crash ----------

export type CrashPhase = 'connecting' | 'idle' | 'betting' | 'starting' | 'running' | 'crashed';

export interface CrashRound {
  roundId: string;
  roundNumber: number;
  serverSeedHash: string;
}

export interface CrashBetView {
  username: string;
  bet: string;
  cashoutX100: number | null;
  payout: string | null;
}

export interface CrashRecent {
  roundNumber: number;
  crashPoint: number; // in hundredths: 250 = 2.50x
  serverSeed: string;
  serverSeedHash: string;
}

export interface CrashSnapshot {
  phase: Exclude<CrashPhase, 'connecting'>;
  serverNow: number;
  round: CrashRound | null;
  bettingEndsAt: number | null;
  startedAt: number | null;
  growthPerMs: number;
  crashPoint: number | null;
  bets: CrashBetView[];
  recent: CrashRecent[];
}

export interface CrashPlaceResult {
  roundNumber: number;
  bet: string;
  autoCashoutX100: number | null;
  balance: string;
}

export interface CrashCashoutResult {
  roundNumber: number;
  multiplierX100: number;
  payout: string;
  balance: string;
}

export interface MyCrashBet {
  id: string;
  roundNumber: number;
  bet: string;
  cashoutX100: number | null;
  payout: string | null;
  status: string;
  crashPoint: number | null;
  createdAt: string;
}