export interface TxRow {
  id: string;
  type: string;
  game: string | null;
  amount: string;
  from: string;
  to: string;
  createdAt: string;
}

export interface AuditRow {
  id: string;
  action: string;
  actor: string;
  target: string | null;
  amount: string | null;
  ip: string | null;
  createdAt: string;
}

// One line of the wallet statement
export interface ActivityRow {
  id: string;
  type: string;
  game: string | null;
  amount: string;
  balanceAfter: string;
  createdAt: string;
}

// One finished game
export interface MyRound {
  id: string;
  game: string;
  bet: string;
  payout: string;
  createdAt: string;
  summary: string | null;
}

export interface Paged<T> {
  rows: T[];
  total: number;
}

export interface MyStats {
  games: number;
  wins: number;
  losses: number;
  pushes: number; // the stake came back unchanged
  net: string;
}

export interface SystemStatus {
  api: { ok: boolean; uptimeSeconds: number };
  database: { ok: boolean; latencyMs: number };
  gameEngine: { ok: boolean; phase: string; round: number | null };
  node: string;
  memoryMb: number;
}