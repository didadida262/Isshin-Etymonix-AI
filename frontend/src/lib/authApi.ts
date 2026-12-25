const API_BASE = '/api';

const ACCESS_TOKEN_KEY = 'etymonix_access_token';
const REFRESH_TOKEN_KEY = 'etymonix_refresh_token';

export interface AuthUser {
  id: string;
  email: string;
  nickname?: string;
  created_at: string;
  last_sign_in_at: string | null;
  has_avatar?: boolean;
  avatar_updated_at?: string | null;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

async function parseDetail(res: Response): Promise<string> {
  let detail = await res.text().catch(() => '');
  try {
    const json = JSON.parse(detail) as { detail?: string | Array<{ msg?: string }> };
    if (typeof json.detail === 'string') {
      detail = json.detail;
    } else if (Array.isArray(json.detail) && json.detail[0]?.msg) {
      detail = json.detail[0].msg;
    }
  } catch {
    /* keep raw */
  }
  return detail || `Request failed (${res.status})`;
}

export function loadStoredTokens(): { access_token: string; refresh_token: string } | null {
  const access_token = localStorage.getItem(ACCESS_TOKEN_KEY);
  const refresh_token = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!access_token || !refresh_token) return null;
  return { access_token, refresh_token };
}

export function storeTokens(tokens: Pick<TokenPair, 'access_token' | 'refresh_token'>): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
}

export function clearTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/** access JWT 是否仍可用（提前 60s 视为过期，触发刷新） */
export function isAccessTokenFresh(accessToken: string, skewSeconds = 60): boolean {
  try {
    const parts = accessToken.split('.');
    if (parts.length < 2) return false;
    const payload = JSON.parse(
      atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))
    ) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 > Date.now() + skewSeconds * 1000;
  } catch {
    return false;
  }
}

export async function register(email: string, password: string): Promise<TokenPair> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as TokenPair;
}

export async function login(email: string, password: string): Promise<TokenPair> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as TokenPair;
}

export async function refresh(refreshToken: string): Promise<TokenPair> {
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as TokenPair;
}

/** 进行中的 refresh；并发调用共用这一次，避免轮换把 R1 用两次 */
let refreshInFlight: Promise<TokenPair> | null = null;

/**
 * 单飞换票：同一时刻只打一次 /auth/refresh，其余 await 同一 Promise。
 * 成功会写入 localStorage；失败不在这里 clear（由调用方按「是否仍是旧 refresh」决定）。
 */
export function refreshSessionSingleFlight(refreshToken: string): Promise<TokenPair> {
  if (refreshInFlight) return refreshInFlight;

  const requested = refreshToken;
  refreshInFlight = (async () => {
    try {
      const latest = loadStoredTokens();
      // 已有更新后的 token（上一轮单飞刚写完），直接复用
      if (
        latest &&
        latest.refresh_token !== requested &&
        isAccessTokenFresh(latest.access_token)
      ) {
        return {
          access_token: latest.access_token,
          refresh_token: latest.refresh_token,
          token_type: 'bearer',
        };
      }

      const tokenToUse = latest?.refresh_token || requested;
      const tokens = await refresh(tokenToUse);
      storeTokens(tokens);
      return tokens;
    } catch (err) {
      // 并发里别人已换到新票并写入；本请求带着旧 R 失败时，读最新存储兜底
      const latest = loadStoredTokens();
      if (
        latest &&
        latest.refresh_token !== requested &&
        isAccessTokenFresh(latest.access_token)
      ) {
        return {
          access_token: latest.access_token,
          refresh_token: latest.refresh_token,
          token_type: 'bearer',
        };
      }
      throw err;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/** 仅当 localStorage 里仍是这次失败用的 refresh 时才清空，避免误删刚写入的新票 */
export function clearTokensIfRefreshMatches(refreshToken: string): void {
  const latest = loadStoredTokens();
  if (!latest || latest.refresh_token === refreshToken) {
    clearTokens();
  }
}

export async function logout(refreshToken: string | null): Promise<void> {
  if (!refreshToken) return;
  await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => undefined);
}

export async function fetchMe(accessToken: string): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as AuthUser;
}

export async function updateNickname(
  accessToken: string,
  nickname: string
): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/me`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ nickname }),
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as AuthUser;
}

export async function fetchAvatarBlob(accessToken: string): Promise<Blob | null> {
  const res = await fetch(`${API_BASE}/me/avatar`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await parseDetail(res));
  return await res.blob();
}

export async function uploadAvatar(
  accessToken: string,
  file: Blob,
  filename = 'avatar.jpg'
): Promise<AuthUser> {
  const body = new FormData();
  body.append('file', file, filename);
  const res = await fetch(`${API_BASE}/me/avatar`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${accessToken}` },
    body,
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as AuthUser;
}

export async function deleteAvatar(accessToken: string): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/me/avatar`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(await parseDetail(res));
  return (await res.json()) as AuthUser;
}
