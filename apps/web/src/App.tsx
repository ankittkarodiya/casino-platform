import { useEffect, type ReactElement } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import GameLayout from './components/GameLayout';
import Layout from './components/Layout';
import RequireRole from './components/RequireRole';
import { GAMES } from './games/registry';
import { PUBLIC_LOGIN_PATH, SUPERADMIN_LOGIN_PATH } from './lib/routes';
import FairnessPage from './pages/FairnessPage';
import LobbyPage from './pages/LobbyPage';
import LoginPage from './pages/LoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PlayersPage from './pages/admin/PlayersPage';
import HistoryPage from './pages/player/HistoryPage';
import PlayerDashboardPage from './pages/player/PlayerDashboardPage';
import AccountPage from './pages/shared/AccountPage';
import ReportsPage from './pages/shared/ReportsPage';
import TransactionsPage from './pages/shared/TransactionsPage';
import AdminDetailPage from './pages/superadmin/AdminDetailPage';
import AuditPage from './pages/superadmin/AuditPage';
import ManageAdminsPage from './pages/superadmin/ManageAdminsPage';
import SuperDashboardPage from './pages/superadmin/SuperDashboardPage';
import SuperTransactionsPage from './pages/superadmin/SuperTransactionsPage';
import type { Role } from './types';

// "/" is the player's dashboard. Admins are sent to their own dashboards.
function Home() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <PlayerDashboardPage />;
}

function guard(roles: Role[], element: ReactElement) {
  return <RequireRole roles={roles}>{element}</RequireRole>;
}

// On phones, switching tabs should start at the top of the new page
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Two separate sign-in addresses */}
        <Route path={PUBLIC_LOGIN_PATH} element={<LoginPage portal="public" />} />
        <Route path={SUPERADMIN_LOGIN_PATH} element={<LoginPage portal="superadmin" />} />

        {/* Games open full screen: no sidebar, no menus */}
        <Route element={<GameLayout />}>
          {GAMES.map((g) => {
            const Game = g.component;
            if (!Game) return null;
            return <Route key={g.id} path={`/games/${g.id}`} element={<Game />} />;
          })}
        </Route>

        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />

          {/* Player */}
          <Route path="/games" element={guard(['player'], <LobbyPage />)} />
          <Route path="/history" element={guard(['player'], <HistoryPage />)} />
          <Route path="/fairness" element={guard(['player'], <FairnessPage />)} />

          {/* Admin */}
          <Route path="/admin" element={guard(['admin'], <AdminDashboardPage />)} />
          <Route path="/admin/players" element={guard(['admin'], <PlayersPage />)} />
          <Route path="/admin/transactions" element={guard(['admin'], <TransactionsPage />)} />
          <Route path="/admin/reports" element={guard(['admin'], <ReportsPage />)} />
          <Route path="/admin/account" element={guard(['admin'], <AccountPage />)} />

          {/* Super admin */}
          <Route path="/superadmin" element={guard(['superadmin'], <SuperDashboardPage />)} />
          <Route path="/superadmin/admins" element={guard(['superadmin'], <ManageAdminsPage />)} />
          <Route path="/superadmin/admins/:adminId" element={guard(['superadmin'], <AdminDetailPage />)} />
          <Route path="/superadmin/transactions" element={guard(['superadmin'], <SuperTransactionsPage />)} />
          <Route path="/superadmin/reports" element={guard(['superadmin'], <ReportsPage />)} />
          <Route path="/superadmin/audit" element={guard(['superadmin'], <AuditPage />)} />
          <Route path="/superadmin/account" element={guard(['superadmin'], <AccountPage />)} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}