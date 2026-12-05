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