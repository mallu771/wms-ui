import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, setAuthHandlers, tokenStore } from '../api/client';
import type { User } from '../api/types';

interface AuthState {
  user: User | null;
  /** True while a stored session is being checked. */
  restoring: boolean;
  restoreError: string | null;
  notice: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  endSession: (notice: string) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [restoring, setRestoring] = useState(() => Boolean(tokenStore.get()));
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const endSession = useCallback((message: string) => {
    tokenStore.clear();
    setUser(null);
    setNotice(message);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = tokenStore.get();
    if (!token) return;
    try {
      const current = await api<User>('/auth/me/');
      // The user may have signed out, or in again, while this request was in flight.
      if (tokenStore.get() !== token) return;
      setUser(current);
      setRestoreError(null);
    } catch (error) {
      // A 401 is handled globally. Anything else keeps the session so it can be retried.
      if (tokenStore.get() === token && error instanceof ApiError && error.status !== 401) {
        setRestoreError(error.message);
      }
    } finally {
      setRestoring(false);
    }
  }, []);

  useEffect(() => {
    setAuthHandlers({ onUnauthorized: endSession, onForbidden: () => void refreshUser() });
    void refreshUser();
  }, [endSession, refreshUser]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await api<{ token: string; user: User }>('/auth/login/', {
      method: 'POST',
      body: { username, password },
    });
    tokenStore.set(result.token);
    setNotice(null);
    setRestoreError(null);
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout/', { method: 'POST', timeoutMs: 5_000 });
    } catch {
      // Signing out locally must work even if the server cannot be reached.
    }
    tokenStore.clear();
    setUser(null);
    setNotice(null);
  }, []);

  const value = useMemo(
    () => ({ user, restoring, restoreError, notice, login, logout, endSession, refreshUser }),
    [user, restoring, restoreError, notice, login, logout, endSession, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** For pages that only render once signed in. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('No signed-in user');
  return user;
}
