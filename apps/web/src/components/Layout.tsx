import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatChips } from '../lib/format';

const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'active' : '');

export default function Layout() {
  const { user, loading, balance, logout } = useAuth();

  if (loading) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;

  const balanceLabel =
    user.role === 'superadmin' ? 'Reserve Bank' : user.role === 'admin' ? 'Credits' : 'Chips';

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          ♠ <span>Casino</span>Platform
        </Link>

        <nav className="nav">
          {user.role === 'player' && (
            <>
              <NavLink to="/" end className={navClass}>Lobby</NavLink>
              <NavLink to="/fairness" className={navClass}>Fairness</NavLink>
            </>
          )}
          {user.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>Dashboard</NavLink>
          )}
          {user.role === 'superadmin' && (
            <NavLink to="/superadmin" className={navClass}>Dashboard</NavLink>
          )}
        </nav>

        <div className="topbar-right">
          <span className="balance">
            <small>{balanceLabel}</small>
            {balance === null ? '…' : formatChips(balance)}
          </span>
          <span className="muted small">
            {user.username} · {user.role}
          </span>
          <button className="btn ghost small" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </>
  );
}