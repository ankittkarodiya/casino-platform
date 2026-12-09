import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthContext';
import PageHeader from '../../components/PageHeader';
import PasswordInput from '../../components/PasswordInput';
import { api, errorMessage, setToken } from '../../lib/api';

const ROLE_LABEL = { superadmin: 'Super Admin', admin: 'Admin', player: 'Player' } as const;

export default function AccountPage() {
  const { user } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const problem =
    next.length > 0 && next.length < 8
      ? 'The new password needs at least 8 characters.'
      : next.length > 72
        ? 'The new password can be at most 72 characters.'
        : confirm.length > 0 && confirm !== next
          ? 'The two new passwords do not match.'
          : next !== '' && next === current
            ? 'Choose a password different from the current one.'
            : null;

  const canSubmit =
    !busy && current !== '' && next.length >= 8 && next.length <= 72 && next === confirm && next !== current;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ ok: boolean; accessToken: string }>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: current, newPassword: next },
      });
      setToken(r.accessToken); // keeps this browser signed in
      setCurrent('');
      setNext('');
      setConfirm('');
      setMsg({ kind: 'ok', text: 'Password changed. Use the new password next time you sign in.' });
    } catch (err) {
      setMsg({ kind: 'err', text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Account" subtitle="Your sign-in details" />

      <div className="narrow">
        <div className="card">
          <ul className="status-list">
            <li><span>Username</span><strong>{user?.username}</strong></li>
            <li><span>Role</span><strong>{user ? ROLE_LABEL[user.role] : ''}</strong></li>
          </ul>
        </div>

        <form className="card" onSubmit={submit}>
          <h2>Change password</h2>

          <div className="field">
            <label>Current password</label>
            <PasswordInput value={current} onChange={setCurrent} autoComplete="current-password" disabled={busy} />
          </div>
          <div className="field">
            <label>New password</label>
            <PasswordInput value={next} onChange={setNext} autoComplete="new-password" disabled={busy} />
            <div className="hint">8 to 72 characters.</div>
          </div>
          <div className="field">
            <label>Confirm new password</label>
            <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" disabled={busy} />
          </div>

          {problem && <p className="lose-text small">{problem}</p>}
          <button className="btn primary block" disabled={!canSubmit}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
          {msg && <div className={`msg ${msg.kind}`}>{msg.text}</div>}
        </form>
      </div>
    </>
  );
}