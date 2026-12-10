import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi, SESSION_KEY, setUnauthorizedHandler } from '../api/client';
import type { AuthResponse, User } from '../api/types';

/**
 * Session state for the SPA.
 *
 * The JWT lives in sessionStorage: it survives page reloads but
 * is cleared when the tab closes, which limits exposure compared
 * with localStorage. Trade-off (documented in the README):
 * sessionStorage is readable by any script on the page, so an
 * XSS bug could exfiltrate the token; httpOnly cookies would
 * prevent that but need CSRF protection and same-site handling.
 * For this kata the API is a separate origin with bearer auth,
 * and React's escaping plus no dangerouslySetInnerHTML keeps the
 * XSS surface small.
 */

interface Session {
  accessToken: string;
  user: User;
}

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (
      typeof parsed.accessToken !== 'string' ||
      !parsed.user ||
      typeof parsed.user.email !== 'string'
    ) {
      return null;
    }
    return parsed as Session;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);

  const persist = useCallback((response: AuthResponse) => {
    const next: Session = {
      accessToken: response.accessToken,
      user: response.user,
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  // A 401 from any API call signs the app out; ProtectedRoute
  // then redirects to /login on the next render.
  useEffect(() => {
    setUnauthorizedHandler(() => setSession(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      persist(await authApi.login({ email, password }));
    },
    [persist],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      persist(await authApi.register({ name, email, password }));
    },
    [persist],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      isAdmin: session?.user.role === 'ADMIN',
      login,
      register,
      logout,
    }),
    [session, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
