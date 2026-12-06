import Icon, { type IconName } from './Icon';

interface Props {
  label: string;
  value: string;
  sub?: string;
  tone?: 'good' | 'bad' | 'neutral';
  icon?: IconName;
}

export default function KpiCard({ label, value, sub, tone = 'neutral', icon }: Props) {
  return (
    <div className={icon ? 'kpi with-icon' : 'kpi'}>
      {icon && (
        <span className="kpi-icon">
          <Icon name={icon} />
        </span>
      )}
      <div>
        <div className="kpi-label">{label}</div>
        <div className={`kpi-value ${tone}`}>{value}</div>
        {sub && <div className="kpi-sub">{sub}</div>}
      </div>
    </div>
  );
}