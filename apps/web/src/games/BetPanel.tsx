import { useAuth } from '../auth/AuthContext';
import { formatChips } from '../lib/format';

interface Props {
  bet: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function BetPanel({ bet, onChange, disabled }: Props) {
  const { balance } = useAuth();
  const current = Number(bet) || 0;
  const max = Math.min(Number(balance ?? 0), 1_000_000);

  const set = (n: number) => onChange(String(Math.max(0, Math.floor(n))));

  return (
    <div className="field">
      <label>Bet amount</label>
      <input
        className="input"
        inputMode="numeric"
        value={bet}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
      />
      <div className="row">
        <button type="button" className="btn small ghost" disabled={disabled} onClick={() => set(10)}>Min</button>
        <button type="button" className="btn small ghost" disabled={disabled} onClick={() => set(current / 2)}>½</button>
        <button type="button" className="btn small ghost" disabled={disabled} onClick={() => set(current * 2)}>2×</button>
        <button type="button" className="btn small ghost" disabled={disabled} onClick={() => set(max)}>Max</button>
      </div>
      <div className="hint">
        Min 10 · Max 1,000,000 · Balance {formatChips(balance ?? 0)}
      </div>
    </div>
  );
}