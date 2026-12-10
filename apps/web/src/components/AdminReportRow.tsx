import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatChips, formatSigned } from '../lib/format';
import type { AdminRow } from '../reportTypes';

interface Props {
  admin: AdminRow;
  onToggle: () => Promise<void>;
  onReset: () => void;
  onMint: (amount: number) => Promise<void>;
}

export default function AdminReportRow({ admin, onToggle, onReset, onMint }: Props) {
  const [amount, setAmount] = useState('1000');
  const [busy, setBusy] = useState(false);

  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= 1_000_000_000;
  const profit = BigInt(admin.houseProfit);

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
      <td className="first">
        <Link className="row-link" to={`/superadmin/admins/${admin.id}`}>
          {admin.username}
        </Link>{' '}
        <span className={`badge ${admin.status}`}>{admin.status}</span>
      </td>
      <td className="num" data-label="Players">
        {admin.players} <span className="muted small">({admin.activePlayers} active)</span>
      </td>
      <td className="num" data-label="Turnover">
        {formatChips(admin.turnover)}
      </td>
      <td
        className={`num ${profit > 0n ? 'win-text' : profit < 0n ? 'lose-text' : ''}`}
        data-label="House profit"
      >
        {formatSigned(profit)}
      </td>
      <td className="num" data-label="Credits">
        {formatChips(admin.credits)}
      </td>
      <td data-label="Mint credits">
        <div className="inline-form">
          <input
            className="input small"
            inputMode="numeric"
            value={amount}
            disabled={busy}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
          <button
            className="btn small primary"
            disabled={busy || !valid}
            onClick={() => wrap(() => onMint(n))}
          >
            Mint
          </button>
        </div>
      </td>
      <td className="actions">
        <Link className="btn small ghost" to={`/superadmin/admins/${admin.id}`}>
          Players →
        </Link>
        <button className="btn small ghost" disabled={busy} onClick={onReset}>
          Reset password
        </button>
        <button className="btn small ghost" disabled={busy} onClick={() => wrap(onToggle)}>
          {admin.status === 'active' ? 'Suspend' : 'Activate'}
        </button>
      </td>
    </tr>
  );
}