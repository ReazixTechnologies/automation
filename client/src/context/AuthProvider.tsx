import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiRequestError } from '@/lib/api';
import type { AuthUser, LoginPayload, RegisterPayload, RegisterResult } from '@/types/auth';
import { AuthContext, type AuthContextValue } from './auth-context';

/**
 * The single source of truth for "who is signed in".
 *
 * The JWT itself lives in an httpOnly cookie the browser cannot read, so the
 * app never holds a token in JavaScript. On mount it asks the server who the
 * cookie belongs to; that answer — not any client-side flag — is what makes
 * the UI consider the user authenticated. A cookie that is missing, expired or
 * tampered with simply resolves to `null` and the user sees the login screen.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const { user: current } = await api.get<{ user: AuthUser }>('/auth/me');
      setUser(current);
      return current;
    } catch (error) {
      // 401 is the ordinary "not signed in" answer, not a failure worth
      // surfacing. Anything else (server down, 500) also leaves the app
      // signed out, which is the safe direction to fail in.
      if (!(error instanceof ApiRequestError) || !error.isNetworkError) {
        setUser(null);
        return null;
      }
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await refreshUser();
      if (!cancelled) setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const { user: signedIn } = await api.post<{ user: AuthUser }>('/auth/login', payload);
    setUser(signedIn);
    return signedIn;
  }, []);

  const register = useCallback(
    (payload: RegisterPayload): Promise<RegisterResult> =>
      // Registering deliberately does not sign the user in — they land on the
      // login screen and authenticate with the credentials they just chose.
      api.post<RegisterResult>('/auth/register', payload),
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } finally {
      // Even if the request fails the local session must end.
      setUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
