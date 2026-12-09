import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api';
import type { User } from '../types';

export type LoginPortal = 'public' | 'superadmin';

interface AuthState {
  user: User | null;
  loading: boolean;
  balance: string | null;
  login: (username: string, password: string, portal?: LoginPortal) => Promise<User>;
  logout: () => void;
  refreshBalance: () => Promise<void>;
  setBalance: (balance: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !!getToken());

  const refreshBalance = useCallback(async () => {
    try {
      const r = await api<{ balance: string }>('/ledger/me');
      setBalance(r.balance);
    } catch {
      // the balance chip just keeps its old value
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setBalance(null);
  }, []);

  // Any 401 from the API (expired or suspended) logs the user out
  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // On page load, restore the session if a token is saved
  useEffect(() => {
    if (!getToken()) return;
    api<User>('/auth/me')
      .then(async (u) => {
        setUser(u);
        await refreshBalance();
      })
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, [refreshBalance]);

  const login = useCallback(
    async (username: string, password: string, portal: LoginPortal = 'public') => {
      const path = portal === 'superadmin' ? '/auth/superadmin/login' : '/auth/login';
      const r = await api<{ accessToken: string; user: User }>(path, {
        method: 'POST',
        body: { username, password },
      });
      setToken(r.accessToken);
      setUser(r.user);
      await refreshBalance();
      return r.user;
    },
    [refreshBalance],
  );

  const value = useMemo(
    () => ({ user, loading, balance, login, logout, refreshBalance, setBalance }),
    [user, loading, balance, login, logout, refreshBalance],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}