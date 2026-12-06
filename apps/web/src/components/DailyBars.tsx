import { formatChips } from '../lib/format';

interface Point {
  label: string;
  value: number;
}

interface Props {
  title: string;
  points: Point[];
  // true: green bars above the line for gains, red below for losses
  signed?: boolean;
}

const W = 640;
const H = 150;
const PAD = 6;

export default function DailyBars({ title, points, signed = false }: Props) {
  const maxAbs = Math.max(1, ...points.map((p) => Math.abs(p.value)));
  const hasNegative = signed && points.some((p) => p.value < 0);

  // The zero line sits at the bottom, or in the middle when there are losses
  const zeroY = hasNegative ? H / 2 : H - PAD;
  const room = hasNegative ? H / 2 - PAD : H - 2 * PAD;
  const scale = room / maxAbs;

  const slot = (W - 2 * PAD) / Math.max(points.length, 1);
  const barW = Math.max(2, slot * 0.7);

  return (
    <div className="chart">
      <div className="chart-title">{title}</div>
      <svg className="chart-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <line x1={PAD} x2={W - PAD} y1={zeroY} y2={zeroY} stroke="#cfcfcf" strokeWidth={1} />
        {points.map((p, i) => {
          const h = p.value === 0 ? 0 : Math.max(Math.abs(p.value) * scale, 1);
          const x = PAD + i * slot + (slot - barW) / 2;
          const y = p.value >= 0 ? zeroY - h : zeroY;
          const fill = !signed ? '#b8b8b8' : p.value >= 0 ? '#16a34a' : '#dc2626';
          return (
            <rect key={p.label} x={x} y={y} width={barW} height={h} rx={1.5} fill={fill}>
              <title>{`${p.label}: ${formatChips(p.value)}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="chart-axis">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}
