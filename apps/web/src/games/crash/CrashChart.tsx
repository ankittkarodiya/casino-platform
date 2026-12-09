import type { CrashPhase } from '../../types';
import { liveMultiplierX100 } from './math';

interface Props {
  phase: CrashPhase;
  now: number;
  bettingEndsAt: number | null;
  startedAt: number | null;
  growthPerMs: number;
  crashPoint: number | null;
}

const W = 600;
const H = 240;
const PAD = 12;

export default function CrashChart({
  phase,
  now,
  bettingEndsAt,
  startedAt,
  growthPerMs,
  crashPoint,
}: Props) {
  let big = '…';
  let sub = 'Connecting to the live game';
  let cls = '';

  if (phase === 'betting') {
    const left = Math.max(0, (bettingEndsAt ?? 0) - now);
    big = left > 0 ? `${(left / 1000).toFixed(1)}s` : 'Starting…';
    sub = 'Place your bets';
  } else if (phase === 'starting') {
    big = 'Starting…';
    sub = 'Bets are locked';
  } else if (phase === 'running') {
    big = `${(liveMultiplierX100(startedAt, now, growthPerMs) / 100).toFixed(2)}×`;
    sub = 'Cash out before it crashes!';
    cls = 'running';
  } else if (phase === 'crashed' && crashPoint !== null) {
    big = `${(crashPoint / 100).toFixed(2)}×`;
    sub = 'Crashed';
    cls = 'crashed';
  }

  // The curve: how far the rocket has climbed so far
  let points = '';
  let tip: { x: number; y: number } | null = null;
  if (phase === 'running' || (phase === 'crashed' && crashPoint !== null)) {
    const tEnd =
      phase === 'crashed' && crashPoint !== null
        ? Math.log(crashPoint / 100) / growthPerMs
        : Math.max(0, now - (startedAt ?? now));
    const maxT = Math.max(tEnd, 4000);
    const maxM = Math.max(Math.exp(growthPerMs * tEnd), 2);
    const samples = 60;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = (tEnd * i) / samples;
      const m = Math.exp(growthPerMs * t);
      const x = PAD + (t / maxT) * (W - 2 * PAD);
      const y = H - PAD - ((m - 1) / (maxM - 1)) * (H - 2 * PAD);
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
      if (i === samples) tip = { x, y };
    }
    points = pts.join(' ');
  }

  const color = phase === 'crashed' ? '#dc2626' : '#16a34a';

  // The rocket sits on the launch pad before the round, rides the tip of the curve, then explodes
  const flying = phase === 'running' && tip !== null;
  const crashed = phase === 'crashed' && tip !== null;
  const pos = tip
    ? { left: `${((tip as { x: number }).x / W) * 100}%`, top: `${((tip as { y: number }).y / H) * 100}%` }
    : { left: '5%', top: '86%' };

  return (
    <div className="crash-stage">
      <div className={`crash-big ${cls}`}>{big}</div>
      <div className="crash-sub">{sub}</div>
      <div className="crash-plot">
        <svg className="crash-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          {points && (
            <polyline points={points} fill="none" stroke={color} strokeWidth={4} strokeLinejoin="round" />
          )}
        </svg>
        <span className={crashed ? 'rocket boom' : flying ? 'rocket' : 'rocket idle'} style={pos} aria-hidden="true">
          {crashed ? '💥' : '🚀'}
        </span>
      </div>
    </div>
  );
}