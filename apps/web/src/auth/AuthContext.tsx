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
import { rememberPortal } from '../lib/portal';

export type LoginPortal = 'public' | 'superadmin';

interface AuthState {
  user: User | null;
  loading: boolean;
  balance: string | null;
  notice: string | null; // e.g. "signed in on another device"
  login: (username: string, password: string, portal?: LoginPortal) => Promise<User>;
  logout: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  setBalance: (balance: string) => void;
}

const AuthContext = createContext<AuthState | null>(null);

const SESSION_ENDED_TEXT = 'You were signed out because this account signed in on another device.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !!getToken());

  const refreshBalance = useCallback(async () => {
    try {
      const r = await api<{ balance: string }>('/ledger/me');
      setBalance(r.balance);
    } catch {
      // the balance chip just keeps its old value
    }
  }, []);

  // Forget the login in this browser (no server call)
  const clearSession = useCallback((reason: string | null) => {
    setToken(null);
    setUser(null);
    setBalance(null);
    setNotice(reason);
  }, []);

  // The user pressed "Log out": end the session on the server too
  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST', body: {} });
    } catch {
      // already signed out
    }
    clearSession(null);
  }, [clearSession]);

  // Any 401 from the API (expired, suspended, or signed in elsewhere) clears this login
  useEffect(() => {
    setUnauthorizedHandler((message) =>
      clearSession(message === 'SESSION_ENDED' ? SESSION_ENDED_TEXT : null),
    );
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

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
      rememberPortal(portal);
      setNotice(null);
      setUser(r.user);
      await refreshBalance();
      return r.user;
    },
    [refreshBalance],
  );

  const value = useMemo(
    () => ({ user, loading, balance, notice, login, logout, refreshBalance, setBalance }),
    [user, loading, balance, notice, login, logout, refreshBalance],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}