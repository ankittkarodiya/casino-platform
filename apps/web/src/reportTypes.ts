export interface ReportSummary {
  turnover: string;
  paidOut: string;
  houseProfit: string;
  houseEdgePct: string | null;
  bets: number;
  activePlayers: number;
  totalPlayers: number;
}

export interface GameRow {
  game: string;
  bets: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
  houseEdgePct: string | null;
}

export interface DayRow {
  day: string; // YYYY-MM-DD (UTC)
  bets: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
}

export interface AdminRow {
  id: string;
  username: string;
  status: 'active' | 'suspended';
  createdAt: string;
  credits: string;
  players: number;
  activePlayers: number;
  turnover: string;
  paidOut: string;
  houseProfit: string;
}

export interface PlayerReportRow {
  id: string;
  username: string;
  status: 'active' | 'suspended';
  createdAt: string;
  balance: string;
  bets: number;
  turnover: string;
  houseProfit: string;
  lastBetAt: string | null;
}

export interface Economy {
  minted: string;
  circulation: string;
  reserveBank: string;
  admins: number;
  players: number;
}
