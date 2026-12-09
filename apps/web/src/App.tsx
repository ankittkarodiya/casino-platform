import { useEffect, type ReactElement } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import RequireRole from './components/RequireRole';
import { GAMES } from './games/registry';
import FairnessPage from './pages/FairnessPage';
import LobbyPage from './pages/LobbyPage';
import LoginPage from './pages/LoginPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PlayersPage from './pages/admin/PlayersPage';
import HistoryPage from './pages/player/HistoryPage';
import PlayerDashboardPage from './pages/player/PlayerDashboardPage';
import ReportsPage from './pages/shared/ReportsPage';
import TransactionsPage from './pages/shared/TransactionsPage';
import AdminDetailPage from './pages/superadmin/AdminDetailPage';
import AuditPage from './pages/superadmin/AuditPage';
import CreditsPage from './pages/superadmin/CreditsPage';
import ManageAdminsPage from './pages/superadmin/ManageAdminsPage';
import SuperDashboardPage from './pages/superadmin/SuperDashboardPage';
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
        <Route path="/login" element={<LoginPage />} />

        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />

          {/* Player */}
          <Route path="/games" element={guard(['player'], <LobbyPage />)} />
          {GAMES.map((g) => {
            const Game = g.component;
            if (!Game) return null;
            return <Route key={g.id} path={`/games/${g.id}`} element={guard(['player'], <Game />)} />;
          })}
          <Route path="/history" element={guard(['player'], <HistoryPage />)} />
          <Route path="/fairness" element={guard(['player'], <FairnessPage />)} />

          {/* Admin */}
          <Route path="/admin" element={guard(['admin'], <AdminDashboardPage />)} />
          <Route path="/admin/players" element={guard(['admin'], <PlayersPage />)} />
          <Route path="/admin/transactions" element={guard(['admin'], <TransactionsPage />)} />
          <Route path="/admin/reports" element={guard(['admin'], <ReportsPage />)} />

          {/* Super admin */}
          <Route path="/superadmin" element={guard(['superadmin'], <SuperDashboardPage />)} />
          <Route path="/superadmin/admins" element={guard(['superadmin'], <ManageAdminsPage />)} />
          <Route path="/superadmin/admins/:adminId" element={guard(['superadmin'], <AdminDetailPage />)} />
          <Route path="/superadmin/credits" element={guard(['superadmin'], <CreditsPage />)} />
          <Route path="/superadmin/transactions" element={guard(['superadmin'], <TransactionsPage />)} />
          <Route path="/superadmin/reports" element={guard(['superadmin'], <ReportsPage />)} />
          <Route path="/superadmin/audit" element={guard(['superadmin'], <AuditPage />)} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}