import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import Layout from './components/Layout';
import RequireRole from './components/RequireRole';
import { GAMES } from './games/registry';
import AdminDetailPage from './pages/AdminDetailPage';
import AdminPage from './pages/AdminPage';
import FairnessPage from './pages/FairnessPage';
import LobbyPage from './pages/LobbyPage';
import LoginPage from './pages/LoginPage';
import SuperAdminPage from './pages/SuperAdminPage';

// "/" shows the lobby for players and sends admins to their own dashboard
function Home() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'superadmin') return <Navigate to="/superadmin" replace />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <LobbyPage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />

        {GAMES.map((g) => {
          const Game = g.component;
          if (!Game) return null;
          return (
            <Route
              key={g.id}
              path={`/games/${g.id}`}
              element={
                <RequireRole roles={['player']}>
                  <Game />
                </RequireRole>
              }
            />
          );
        })}

        <Route
          path="/fairness"
          element={
            <RequireRole roles={['player']}>
              <FairnessPage />
            </RequireRole>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireRole roles={['admin']}>
              <AdminPage />
            </RequireRole>
          }
        />
        <Route
          path="/superadmin"
          element={
            <RequireRole roles={['superadmin']}>
              <SuperAdminPage />
            </RequireRole>
          }
        />
        <Route
          path="/superadmin/admins/:adminId"
          element={
            <RequireRole roles={['superadmin']}>
              <AdminDetailPage />
            </RequireRole>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}