import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { APIError } from '@/src/shared/api/types';
import { request } from '@/src/shared/api/client';

import { clearTokens, loadTokens, saveTokens } from './token-storage';
import type { AuthResult, AuthUser, SessionTokens } from './types';

type AuthContextValue = {
  bootstrapped: boolean;
  isAuthenticated: boolean;
  loading: boolean;
  error: string | null;
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  authedRequest: <T>(path: string, options?: { method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown }) => Promise<T>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function pickAccessToken(payload: AuthResult): string {
  return payload.access_token || payload.token;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [bootstrapped, setBootstrapped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokens, setTokens] = useState<SessionTokens | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      const stored = await loadTokens();
      if (!stored) {
        setBootstrapped(true);
        return;
      }

      setTokens(stored);
      try {
        const me = await request<AuthUser>('/api/v1/auth/me', { token: stored.accessToken });
        setUser(me);
      } catch {
        try {
          const refreshed = await request<AuthResult>('/api/v1/auth/refresh', {
            method: 'POST',
            body: { refresh_token: stored.refreshToken },
          });
          const next: SessionTokens = {
            accessToken: pickAccessToken(refreshed),
            refreshToken: refreshed.refresh_token,
          };
          setTokens(next);
          await saveTokens(next);
          setUser(refreshed.user);
        } catch {
          await clearTokens();
          setTokens(null);
          setUser(null);
        }
      } finally {
        setBootstrapped(true);
      }
    };

    void bootstrap();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await request<AuthResult>('/api/v1/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      const next: SessionTokens = {
        accessToken: pickAccessToken(payload),
        refreshToken: payload.refresh_token,
      };
      setTokens(next);
      setUser(payload.user);
      await saveTokens(next);
    } catch (err) {
      const message = err instanceof APIError ? err.message : 'Login failed';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await request<AuthResult>('/api/v1/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      const next: SessionTokens = {
        accessToken: pickAccessToken(payload),
        refreshToken: payload.refresh_token,
      };
      setTokens(next);
      setUser(payload.user);
      await saveTokens(next);
    } catch (err) {
      const message = err instanceof APIError ? err.message : 'Registration failed';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async (): Promise<SessionTokens | null> => {
    if (!tokens?.refreshToken) {
      return null;
    }
    try {
      const payload = await request<AuthResult>('/api/v1/auth/refresh', {
        method: 'POST',
        body: { refresh_token: tokens.refreshToken },
      });
      const next: SessionTokens = {
        accessToken: pickAccessToken(payload),
        refreshToken: payload.refresh_token,
      };
      setTokens(next);
      setUser(payload.user);
      await saveTokens(next);
      return next;
    } catch {
      return null;
    }
  }, [tokens?.refreshToken]);

  const logout = useCallback(async () => {
    setLoading(true);
    try {
      if (tokens?.refreshToken) {
        await request('/api/v1/auth/logout', {
          method: 'POST',
          body: { refresh_token: tokens.refreshToken },
        });
      }
    } catch {
      // best-effort logout on server
    } finally {
      await clearTokens();
      setTokens(null);
      setUser(null);
      setLoading(false);
      setError(null);
    }
  }, [tokens?.refreshToken]);

  const authedRequest = useCallback<AuthContextValue['authedRequest']>(
    async (path, options) => {
      if (!tokens?.accessToken) {
        throw new Error('not authenticated');
      }

      try {
        return await request(path, {
          method: options?.method,
          body: options?.body,
          token: tokens.accessToken,
        });
      } catch (err) {
        const unauthorized = err instanceof APIError && err.status === 401;
        if (!unauthorized) {
          throw err;
        }

        const next = await refresh();
        if (!next?.accessToken) {
          await logout();
          throw err;
        }

        return request(path, {
          method: options?.method,
          body: options?.body,
          token: next.accessToken,
        });
      }
    },
    [logout, refresh, tokens?.accessToken],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      bootstrapped,
      isAuthenticated: Boolean(tokens?.accessToken),
      loading,
      error,
      user,
      login,
      register,
      logout,
      authedRequest,
    }),
    [authedRequest, bootstrapped, error, loading, login, logout, register, tokens?.accessToken, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
