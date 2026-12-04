import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  clearTokens,
  fetchMe,
  isAccessTokenFresh,
  loadStoredTokens,
  login as apiLogin,
  logout as apiLogout,
  refresh as apiRefresh,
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

  useEffect(() => {
    let mounted = true;

    (async () => {
      const stored = loadStoredTokens();
      if (!stored) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const next = await sessionFromTokens(stored.access_token, stored.refresh_token);
        if (mounted) setSession(next);
      } catch {
        try {
          const tokens = await apiRefresh(stored.refresh_token);
          storeTokens(tokens);
          const next = await sessionFromTokens(tokens.access_token, tokens.refresh_token);
          if (mounted) setSession(next);
        } catch {
          clearTokens();
          if (mounted) setSession(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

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
    const refreshToken = session?.refresh_token ?? loadStoredTokens()?.refresh_token ?? null;
    await apiLogout(refreshToken);
    clearTokens();
    setSession(null);
  }, [session]);

  const getAccessToken = useCallback(async () => {
    const stored = loadStoredTokens();
    const access = session?.access_token ?? stored?.access_token ?? null;
    const refreshToken = session?.refresh_token ?? stored?.refresh_token ?? null;

    // 内存里的 access 过期后也要刷新（原先会直接返回过期 token）
    if (access && isAccessTokenFresh(access)) {
      return access;
    }

    if (!refreshToken) {
      clearTokens();
      setSession(null);
      return null;
    }

    try {
      const tokens = await apiRefresh(refreshToken);
      storeTokens(tokens);
      const next = await sessionFromTokens(tokens.access_token, tokens.refresh_token);
      setSession(next);
      return tokens.access_token;
    } catch {
      clearTokens();
      setSession(null);
      return null;
    }
  }, [session]);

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
    }),
    [session, loading, configured, signIn, signUp, signOut, getAccessToken]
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
