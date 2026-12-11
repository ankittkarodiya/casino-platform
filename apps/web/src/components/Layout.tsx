import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { formatChips } from '../lib/format';
import { loginPath } from '../lib/portal';
import { useMediaQuery } from '../lib/useMediaQuery';
import type { Role } from '../types';
import ConfirmDialog from './ConfirmDialog';
import Icon, { type IconName } from './Icon';

interface NavDef {
  to: string;
  label: string; // shown in the sidebar
  short: string; // shown under the icon in the phone tab bar
  icon: IconName;
  end?: boolean;
}

const NAVS: Record<Role, NavDef[]> = {
  superadmin: [
    { to: '/superadmin', label: 'Dashboard', short: 'Home', icon: 'grid', end: true },
    { to: '/superadmin/admins', label: 'Manage Admins', short: 'Admins', icon: 'users' },
    { to: '/superadmin/transactions', label: 'Transactions', short: 'Ledger', icon: 'list' },
    { to: '/superadmin/reports', label: 'Reports', short: 'Reports', icon: 'chart' },
    { to: '/superadmin/audit', label: 'Audit Logs', short: 'Audit', icon: 'clipboard' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', short: 'Home', icon: 'grid', end: true },
    { to: '/admin/players', label: 'Players', short: 'Players', icon: 'users' },
    { to: '/admin/transactions', label: 'Transactions', short: 'Ledger', icon: 'list' },
    { to: '/admin/reports', label: 'Reports', short: 'Reports', icon: 'chart' },
  ],
  player: [
    { to: '/', label: 'Dashboard', short: 'Home', icon: 'grid', end: true },
    { to: '/games', label: 'Games', short: 'Games', icon: 'dice' },
    { to: '/history', label: 'History', short: 'History', icon: 'clock' },
    { to: '/fairness', label: 'Fairness', short: 'Fairness', icon: 'shield' },
  ],
};

const ROLE_LABEL: Record<Role, string> = {
  superadmin: 'Super Admin',
  admin: 'Admin',
  player: 'Player',
};

const linkClass = ({ isActive }: { isActive: boolean }) => (isActive ? 'navitem on' : 'navitem');

export default function Layout() {
  const { user, loading, balance, logout } = useAuth();
  const mobile = useMediaQuery('(max-width: 899px)');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const role = user?.role;

  // Players get the black-and-white casino look, admins keep the light dashboard look
  useEffect(() => {
    if (!role) return;
    document.documentElement.dataset.theme = role === 'player' ? 'player' : 'admin';
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [role]);

  if (loading) return <div className="center">Loading…</div>;
  // The owner goes back to the owner address. Everyone else goes to the normal login.
  if (!user) return <Navigate to={loginPath()} replace />;

  const nav = NAVS[user.role];
  const balanceLabel =
    user.role === 'superadmin' ? 'Reserve Bank' : user.role === 'admin' ? 'Credits' : 'Chips';

  return (
    <div className="shell">
      {/* Wide screens: sidebar with the one and only logout button */}
      {!mobile && (
        <aside className="sidebar">
          <Link to="/" className="side-brand">
            <span className="logo">♠</span>
            <span>
              <b>CasinoPlatform</b>
              <small>{ROLE_LABEL[user.role]}</small>
            </span>
          </Link>

          <nav className="side-nav" aria-label="Main">
            {nav.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="side-spacer" />
          <div className="side-user">{user.username}</div>
          <button type="button" className="navitem" onClick={() => setConfirmOpen(true)}>
            <Icon name="logout" />
            <span>Log out</span>
          </button>
        </aside>
      )}

      <div className="main">
        <header className="topbar">
          {mobile && (
            <Link to="/" className="brand brand-m">
              <span>♠</span>
              <span className="brand-text">
                <span className="gold">Casino</span>Platform
              </span>
            </Link>
          )}

          <div className="topbar-right">
            <span className="balance">
              <small>{balanceLabel}</small>
              {balance === null ? '…' : formatChips(balance)}
            </span>
            {/* Phones: the one and only logout button */}
            {mobile && (
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirmOpen(true)}
                aria-label="Log out"
                title="Log out"
              >
                <Icon name="logout" />
              </button>
            )}
          </div>
        </header>

        <main className={user.role === 'player' ? 'container' : 'container wide'}>
          <Outlet />
        </main>
      </div>

      {mobile && (
        <nav className="tabbar" aria-label="Main">
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              <Icon name={item.icon} />
              <span>{item.short}</span>
            </NavLink>
          ))}
        </nav>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Log out?"
        message="Are you sure you want to log out?"
        confirmLabel="Yes"
        cancelLabel="No"
        onConfirm={() => {
          setConfirmOpen(false);
          void logout();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}