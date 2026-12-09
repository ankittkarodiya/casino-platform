import { useEffect, useState } from 'react';
import { api, errorMessage } from '../lib/api';
import { formatChips, formatSigned } from '../lib/format';
import { reportQuery } from '../lib/reportQuery';
import type { DayRow, GameRow, ReportSummary } from '../reportTypes';
import DailyBars from './DailyBars';
import KpiCard from './KpiCard';

import { GAME_NAMES } from '../lib/labels';

const RANGES = [7, 30, 90];

// const GAME_NAMES: Record<string, string> = {
//   coinflip: 'Coin Flip',
//   dice: 'Dice',
//   crash: 'Crash',
// };

interface Props {
  title: string;
  subtitle?: string;
  days: number;
  onDaysChange: (days: number) => void;
  // Superadmin only: show one admin's players. Leave out for everything (or, for an admin, their own).
  adminId?: string;
}

export default function ReportPanel({ title, subtitle, days, onDaysChange, adminId }: Props) {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [games, setGames] = useState<GameRow[]>([]);
  const [daily, setDaily] = useState<DayRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const q = reportQuery(days, adminId);
    Promise.all([
      api<ReportSummary>(`/reports/summary${q}`),
      api<GameRow[]>(`/reports/by-game${q}`),
      api<DayRow[]>(`/reports/daily${q}`),
    ])
      .then(([s, g, d]) => {
        if (cancelled) return;
        setSummary(s);
        setGames(g);
        setDaily(d);
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [days, adminId]);

  const profit = summary ? BigInt(summary.houseProfit) : 0n;
  const tone = profit > 0n ? 'good' : profit < 0n ? 'bad' : 'neutral';

  return (
    <div className="card">
      <div className="panel-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted small">{subtitle}</p>}
        </div>
        <div className="range">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              className={r === days ? 'seg on' : 'seg'}
              onClick={() => onDaysChange(r)}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      {error && <div className="msg err">{error}</div>}

      {!summary ? (
        <p className="muted">Loading…</p>
      ) : (
        <>
          <div className="kpi-grid">
            <KpiCard label="Turnover" value={formatChips(summary.turnover)} sub="total wagered" />
            <KpiCard label="Paid to players" value={formatChips(summary.paidOut)} sub="winnings paid out" />
            <KpiCard
              label="House profit"
              value={formatSigned(profit)}
              tone={tone}
              sub="turnover minus winnings"
            />
            <KpiCard
              label="House edge"
              value={summary.houseEdgePct === null ? '—' : `${summary.houseEdgePct}%`}
              sub="about 1% over many bets"
            />
            <KpiCard label="Bets" value={formatChips(summary.bets)} sub="bets placed" />
            <KpiCard
              label="Active players"
              value={`${summary.activePlayers} / ${summary.totalPlayers}`}
              sub="bet in this period"
            />
          </div>

          {summary.bets < 500 && (
            <p className="muted small">
              Only {formatChips(summary.bets)} bets so far, so the house edge % is mostly luck at this size. It
              settles near 1% as the number of bets grows.
            </p>
          )}

          <div className="charts-2">
            <DailyBars
              title="Turnover per day"
              points={daily.map((d) => ({ label: d.day, value: Number(d.turnover) }))}
            />
            <DailyBars
              signed
              title="House profit per day"
              points={daily.map((d) => ({ label: d.day, value: Number(d.houseProfit) }))}
            />
          </div>

          <h2>By game</h2>
          {games.length === 0 ? (
            <p className="muted">No bets in this period.</p>
          ) : (
            <div className="table-wrap">
              <table className="stack">
                <thead>
                  <tr>
                    <th>Game</th>
                    <th className="num">Bets</th>
                    <th className="num">Turnover</th>
                    <th className="num">Paid out</th>
                    <th className="num">House profit</th>
                    <th className="num">Edge</th>
                  </tr>
                </thead>
                <tbody>
                  {games.map((g) => {
                    const p = BigInt(g.houseProfit);
                    return (
                      <tr key={g.game}>
                        <td className="first">{GAME_NAMES[g.game] ?? g.game}</td>
                        <td className="num" data-label="Bets">{formatChips(g.bets)}</td>
                        <td className="num" data-label="Turnover">{formatChips(g.turnover)}</td>
                        <td className="num" data-label="Paid out">{formatChips(g.paidOut)}</td>
                        <td
                          className={`num ${p > 0n ? 'win-text' : p < 0n ? 'lose-text' : ''}`}
                          data-label="House profit"
                        >
                          {formatSigned(p)}
                        </td>
                        <td className="num" data-label="Edge">
                          {g.houseEdgePct === null ? '—' : `${g.houseEdgePct}%`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}