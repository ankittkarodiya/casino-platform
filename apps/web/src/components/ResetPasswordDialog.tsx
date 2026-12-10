import { useState } from 'react';
import { errorMessage } from '../lib/api';
import PasswordInput from './PasswordInput';

interface Props {
  username: string;
  onClose: () => void;
  onSubmit: (newPassword: string) => Promise<void>;
}

// Random, easy-to-read password (no look-alike characters like 0/O or 1/l)
function generate(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint32Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

export default function ResetPasswordDialog({ username, onClose, onSubmit }: Props) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const valid = pw.length >= 8 && pw.length <= 72;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onSubmit(pw);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(pw);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard not available, they can read it with the eye button
    }
  }

  return (
    <div className="modal-backdrop" onClick={busy ? undefined : onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h2>Reset password</h2>
        <p className="muted">
          Set a new password for <strong>{username}</strong>. You don't need their old one. They will be
          signed out and must use the new password.
        </p>

        <div className="field">
          <label>New password</label>
          <PasswordInput value={pw} onChange={setPw} autoComplete="new-password" disabled={busy} autoFocus />
        </div>
        <div className="row">
          <button type="button" className="btn small ghost" onClick={() => setPw(generate())} disabled={busy}>
            Generate
          </button>
          <button type="button" className="btn small ghost" onClick={copy} disabled={!pw}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div className="hint">8 to 72 characters. Tap the eye to see it, then tell them their new password in person.</div>

        {error && <div className="msg err">{error}</div>}

        <div className="modal-actions">
          <button className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn primary" onClick={submit} disabled={!valid || busy}>
            {busy ? 'Saving…' : 'Reset password'}
          </button>
        </div>
      </div>
    </div>
  );
}