import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import PasswordInput from '../components/PasswordInput';
import { errorMessage } from '../lib/api';

// One page, two addresses: "public" for players and admins, "superadmin" for the owner
export default function LoginPage({ portal = 'public' }: { portal?: 'public' | 'superadmin' }) {
  const { user, loading, login, notice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <div className="center">Loading…</div>;
  if (user) return <Navigate to="/" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password, portal);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const owner = portal === 'superadmin';

  return (
    <div className="center">
      <form className="card auth-card" onSubmit={onSubmit}>
        <h1>{owner ? 'Owner access' : '♠ Casino Platform'}</h1>
        <p className="muted">
          {owner ? 'Authorised staff only.' : 'Play-money games. No real money, ever.'}
        </p>

        {notice && <div className="msg err">{notice}</div>}

        <div className="field">
          <label>Username</label>
          <input
            className="input"
            value={username}
            autoFocus
            autoComplete="username"
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="field">
          <label>Password</label>
          <PasswordInput value={password} onChange={setPassword} autoComplete="current-password" />
        </div>

        <button className="btn primary block" disabled={busy || !username || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        {error && <div className="msg err">{error}</div>}
      </form>
    </div>
  );
}