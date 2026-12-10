const TOKEN_KEY = 'casino_token';

// Clean up the old shared token from before per-tab logins
try {
  localStorage.removeItem(TOKEN_KEY);
} catch {
  // ignore
}

// Each browser TAB keeps its own login (sessionStorage), so one tab can be player1
// while another tab is admin1.
export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

let onUnauthorized: ((message: string) => void) | null = null;

export function setUnauthorizedHandler(fn: ((message: string) => void) | null): void {
  onUnauthorized = fn;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong';
}

interface Options {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  idempotencyKey?: string;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running?');
  }

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const raw = (data as { message?: string | string[] } | null)?.message;
    const message = Array.isArray(raw) ? raw.join(', ') : raw;
    const isSignIn = path === '/auth/login' || path === '/auth/superadmin/login';
    if (res.status === 401 && !isSignIn) onUnauthorized?.(message ?? '');
    throw new ApiError(res.status, message ?? `Request failed (${res.status})`);
  }

  return data as T;
}