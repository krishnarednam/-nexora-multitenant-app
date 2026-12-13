import { API_URL } from './config';
import type { Session, Tokens } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
  get isNetwork() {
    return this.status === 0;
  }
}

type AuthHooks = {
  getAccessToken: () => string | null;
  /** Called on 401: should refresh and return a new access token, or null when signed out. Throws when the server is unreachable. */
  refresh: () => Promise<string | null>;
};

let hooks: AuthHooks | null = null;
export const setAuthHooks = (h: AuthHooks) => {
  hooks = h;
};

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined | null>;
  auth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
};

function buildUrl(path: string, query?: Options['query']) {
  const qs = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_URL}${path}${qs ? `?${qs}` : ''}`;
}

async function send(path: string, opts: Options, token: string | null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 20_000);
  opts.signal?.addEventListener('abort', () => controller.abort());
  try {
    return await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, 'network', "Can't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

async function toError(res: Response) {
  const json = await res.json().catch(() => null);
  const e = json?.error;
  return new ApiError(res.status, e?.code ?? 'error', e?.message ?? 'Something went wrong.', e?.details?.fields);
}

/** JSON request with automatic one-time token refresh on 401. */
export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const useAuth = opts.auth !== false;
  let res = await send(path, opts, useAuth ? (hooks?.getAccessToken() ?? null) : null);

  if (res.status === 401 && useAuth && hooks) {
    const fresh = await hooks.refresh();
    if (fresh) res = await send(path, opts, fresh);
  }
  if (!res.ok) throw await toError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export type AuthResponse = { tokens: Tokens; session: Session };

// The free API host can take up to a minute to wake. Giving up sooner would drop the
// reply to a request the server still completes (for refresh: the new token).
const WAKE_TIMEOUT_MS = 60_000;

export const authApi = {
  login: (companyCode: string, email: string, password: string) =>
    api<AuthResponse>('/v1/auth/login', { method: 'POST', body: { companyCode, email, password }, auth: false, timeoutMs: WAKE_TIMEOUT_MS }),
  refresh: (refreshToken: string, companyId: string) =>
    api<AuthResponse>('/v1/auth/refresh', { method: 'POST', body: { refreshToken, companyId }, auth: false, timeoutMs: WAKE_TIMEOUT_MS }),
  logout: (refreshToken: string, companyId: string, reason?: 'switch') =>
    api<void>('/v1/auth/logout', {
      method: 'POST', body: { refreshToken, companyId }, auth: false, query: { reason }, timeoutMs: 5000,
    }),
};
