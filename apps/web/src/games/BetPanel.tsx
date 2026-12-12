import { useEffect } from 'react';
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
  // const max = Math.min(Number(balance ?? 0), 1_000_000);
    const max = balance === null ? 1_000_000 : Math.min(Number(balance), 1_000_000);

  // const set = (n: number) => onChange(String(Math.max(0, Math.floor(n))));
  // A bet can never be more than the chips you hold
  const set = (n: number) => onChange(String(Math.min(Math.max(0, Math.floor(n)), max)));

  // If your chips drop below the bet (for example after a loss), the bet follows them down
  useEffect(() => {
    if (balance !== null && Number(bet) > Number(balance)) {
      onChange(String(Math.floor(Number(balance))));
    }
  }, [balance, bet, onChange]);

  return (
    <div className="field">
      <label>Bet amount</label>
      <input
        className="input"
        inputMode="numeric"
        value={bet}
        disabled={disabled}
        // onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 7);
          onChange(digits !== '' && Number(digits) > max ? String(max) : digits);
        }}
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