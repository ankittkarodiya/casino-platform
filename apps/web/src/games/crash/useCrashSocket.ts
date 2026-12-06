import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { getToken } from '../../lib/api';
import type {
  CrashBetView,
  CrashPhase,
  CrashRecent,
  CrashRound,
  CrashSnapshot,
} from '../../types';

export interface CrashView {
  connected: boolean;
  phase: CrashPhase;
  round: CrashRound | null;
  bettingEndsAt: number | null; // in YOUR computer's clock
  startedAt: number | null; // in YOUR computer's clock
  growthPerMs: number;
  crashPoint: number | null;
  bets: CrashBetView[];
  recent: CrashRecent[];
}

const initial: CrashView = {
  connected: false,
  phase: 'connecting',
  round: null,
  bettingEndsAt: null,
  startedAt: null,
  growthPerMs: 0.0001,
  crashPoint: null,
  bets: [],
  recent: [],
};

export function useCrashSocket(): CrashView {
  const [view, setView] = useState<CrashView>(initial);

  useEffect(() => {
    const socket = io({ transports: ['websocket'], auth: { token: getToken() } });

    // Your computer's clock and the server's clock differ a little. Every message carries
    // the server's time, so we measure the gap and convert server times into local times.
    let offset = 0;
    const sync = (serverNow: number) => {
      offset = serverNow - Date.now();
    };
    const local = (serverEpoch: number | null) =>
      serverEpoch === null ? null : serverEpoch - offset;

    socket.on('connect', () => setView((v) => ({ ...v, connected: true })));
    socket.on('disconnect', () => setView((v) => ({ ...v, connected: false })));

    // Sent once when you connect: the full picture of the current round
    socket.on('crash:snapshot', (s: CrashSnapshot) => {
      sync(s.serverNow);
      setView({
        connected: true,
        phase: s.phase,
        round: s.round,
        bettingEndsAt: local(s.bettingEndsAt),
        startedAt: local(s.startedAt),
        growthPerMs: s.growthPerMs,
        crashPoint: s.crashPoint,
        bets: s.bets,
        recent: s.recent,
      });
    });

    socket.on(
      'crash:betting',
      (e: CrashRound & { bettingEndsAt: number; serverNow: number }) => {
        sync(e.serverNow);
        setView((v) => ({
          ...v,
          phase: 'betting',
          round: { roundId: e.roundId, roundNumber: e.roundNumber, serverSeedHash: e.serverSeedHash },
          bettingEndsAt: local(e.bettingEndsAt),
          startedAt: null,
          crashPoint: null,
          bets: [],
        }));
      },
    );

    socket.on(
      'crash:started',
      (e: { startedAt: number; serverNow: number; growthPerMs: number }) => {
        sync(e.serverNow);
        setView((v) => ({
          ...v,
          phase: 'running',
          startedAt: local(e.startedAt),
          bettingEndsAt: null,
          growthPerMs: e.growthPerMs,
        }));
      },
    );

    socket.on('crash:crashed', (e: CrashRecent) => {
      setView((v) => ({
        ...v,
        phase: 'crashed',
        crashPoint: e.crashPoint,
        recent: [e, ...v.recent].slice(0, 20),
      }));
    });

    socket.on('crash:bet', (b: { username: string; bet: string }) => {
      setView((v) => ({
        ...v,
        bets: [...v.bets, { username: b.username, bet: b.bet, cashoutX100: null, payout: null }],
      }));
    });

    socket.on(
      'crash:cashout',
      (c: { username: string; cashoutX100: number; payout: string }) => {
        setView((v) => ({
          ...v,
          bets: v.bets.map((b) =>
            b.username === c.username
              ? { ...b, cashoutX100: c.cashoutX100, payout: c.payout }
              : b,
          ),
        }));
      },
    );

    return () => {
      socket.disconnect();
    };
  }, []);

  return view;
}