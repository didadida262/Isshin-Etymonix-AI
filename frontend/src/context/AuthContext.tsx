import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearTokens,
  clearTokensIfRefreshMatches,
  fetchMe,
  isAccessTokenFresh,
  loadStoredTokens,
  login as apiLogin,
  logout as apiLogout,
  refreshSessionSingleFlight,
  register as apiRegister,
  storeTokens,
  type AuthSession,
  type AuthUser,
} from '../lib/authApi';

interface AuthContextValue {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{
    error: string | null;
    needsEmailConfirmation: boolean;
  }>;
  signOut: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  setUser: (user: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid email or password')) {
    return 'Invalid email or password';
  }
  if (lower.includes('already registered')) {
    return 'This email is already registered';
  }
  if (lower.includes('password') && lower.includes('at least')) {
    return 'Password must be at least 6 characters';
  }
  return message;
}

async function sessionFromTokens(
  access_token: string,
  refresh_token: string
): Promise<AuthSession> {
  const user = await fetchMe(access_token);
  return { access_token, refresh_token, user };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = true;
  const sessionRef = useRef<AuthSession | null>(null);
  sessionRef.current = session;

  /** 换票并写入 session；失败时仅在仍是旧 refresh 时清登录态 */
  const refreshAndEstablish = useCallback(async (refreshToken: string) => {
    try {
      const tokens = await refreshSessionSingleFlight(refreshToken);
      const next = await sessionFromTokens(tokens.access_token, tokens.refresh_token);
      setSession(next);
      return next;
    } catch {
      clearTokensIfRefreshMatches(refreshToken);
      const latest = loadStoredTokens();
      if (latest && isAccessTokenFresh(latest.access_token)) {
        try {
          const next = await sessionFromTokens(latest.access_token, latest.refresh_token);
          setSession(next);
          return next;
        } catch {
          /* fall through */
        }
      }
      if (!loadStoredTokens()) {
        setSession(null);
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const stored = loadStoredTokens();
      if (!stored) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        if (isAccessTokenFresh(stored.access_token)) {
          const next = await sessionFromTokens(
            stored.access_token,
            stored.refresh_token
          );
          if (mounted) setSession(next);
        } else {
          const next = await refreshAndEstablish(stored.refresh_token);
          if (mounted && !next && !loadStoredTokens()) {
            setSession(null);
          }
        }
      } catch {
        const next = await refreshAndEstablish(stored.refresh_token);
        if (mounted && !next && !loadStoredTokens()) {
          setSession(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [refreshAndEstablish]);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const tokens = await apiLogin(email, password);
      storeTokens(tokens);
      const next = await sessionFromTokens(tokens.access_token, tokens.refresh_token);
      setSession(next);
      return { error: null };
    } catch (e) {
      return { error: mapAuthError(e instanceof Error ? e.message : String(e)) };
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    try {
      const tokens = await apiRegister(email, password);
      storeTokens(tokens);
      const next = await sessionFromTokens(tokens.access_token, tokens.refresh_token);
      setSession(next);
      return { error: null, needsEmailConfirmation: false };
    } catch (e) {
      return {
        error: mapAuthError(e instanceof Error ? e.message : String(e)),
        needsEmailConfirmation: false,
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken =
      sessionRef.current?.refresh_token ?? loadStoredTokens()?.refresh_token ?? null;
    await apiLogout(refreshToken);
    clearTokens();
    setSession(null);
  }, []);

  const setUser = useCallback((user: AuthUser) => {
    setSession((prev) => (prev ? { ...prev, user } : prev));
  }, []);

  const getAccessToken = useCallback(async () => {
    const stored = loadStoredTokens();
    const access = sessionRef.current?.access_token ?? stored?.access_token ?? null;
    const refreshToken =
      sessionRef.current?.refresh_token ?? stored?.refresh_token ?? null;

    if (access && isAccessTokenFresh(access)) {
      return access;
    }

    if (!refreshToken) {
      clearTokens();
      setSession(null);
      return null;
    }

    const next = await refreshAndEstablish(refreshToken);
    return next?.access_token ?? null;
  }, [refreshAndEstablish]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      configured,
      signIn,
      signUp,
      signOut,
      getAccessToken,
      setUser,
    }),
    [session, loading, configured, signIn, signUp, signOut, getAccessToken, setUser]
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

export function useAuthOptional() {
  return useContext(AuthContext);
}
