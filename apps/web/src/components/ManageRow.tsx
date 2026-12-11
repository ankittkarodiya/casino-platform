import { useState } from 'react';
import { formatChips, formatSigned } from '../lib/format';
import type { PlayerReportRow } from '../reportTypes';

export interface RowAction {
  label: string;
  variant?: 'primary' | 'ghost';
  run: (amount: number) => Promise<void>;
}

interface Props {
  user: PlayerReportRow;
  actions: RowAction[];
  onToggleStatus: () => Promise<void>;
  onReset?: () => void;
}

export default function ManageRow({ user, actions, onToggleStatus, onReset }: Props) {
  const [amount, setAmount] = useState('100');
  const [busy, setBusy] = useState(false);

  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= 1_000_000_000;
  // The player's result is the mirror image of the house's
  const net = -BigInt(user.houseProfit);

  async function wrap(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  return (
    <tr>
      <td className="first">{user.username}</td>
      <td data-label="Status">
        <span className={`badge ${user.status}`}>{user.status}</span>
      </td>
      <td className="num" data-label="Chips">
        {formatChips(user.balance)}
      </td>
      <td className="num" data-label="Bets">
        {formatChips(user.bets)}
      </td>
      <td
        className={`num ${net > 0n ? 'win-text' : net < 0n ? 'lose-text' : ''}`}
        data-label="Profit / loss"
      >
        {formatSigned(net)}
      </td>
      <td data-label="Amount">
        {actions.length > 0 && (
          <input
            className="input small"
            inputMode="numeric"
            value={amount}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        )}
      </td>
      <td className="actions">
        {actions.map((a) => (
          <button
            key={a.label}
            className={`btn small ${a.variant ?? 'primary'}`}
            disabled={busy || !valid}
            onClick={() => wrap(() => a.run(n))}
          >
            {a.label}
          </button>
        ))}
        {onReset && (
          <button className="btn small ghost" disabled={busy} onClick={onReset}>
            Reset password
          </button>
        )}
        <button className="btn small ghost" disabled={busy} onClick={() => wrap(onToggleStatus)}>
          {user.status === 'active' ? 'Suspend' : 'Activate'}
        </button>
      </td>
    </tr>
  );
}