export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 means no response arrived (offline, timeout, CORS or server down). */
    readonly status: number,
    readonly code?: string,
    readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const TOKEN_KEY = 'wms.token';

// sessionStorage: the session ends with the tab, and two tabs can use different roles.
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

interface Handlers {
  onUnauthorized: (message: string) => void;
  onForbidden: () => void;
}

let handlers: Handlers = { onUnauthorized: () => {}, onForbidden: () => {} };
export const setAuthHandlers = (next: Handlers) => {
  handlers = next;
};

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function toApiError(status: number, payload: unknown): ApiError {
  const body = (payload ?? {}) as Record<string, unknown>;
  const fieldErrors: FieldErrors = {};
  if (status === 400) {
    // DRF validation shape: { field: ["message"] }
    for (const [key, value] of Object.entries(body)) {
      fieldErrors[key] = Array.isArray(value) ? value.join(' ') : String(value);
    }
    const general = fieldErrors.non_field_errors ?? fieldErrors.detail;
    return new ApiError(general ?? 'Check the highlighted fields.', status, 'invalid', fieldErrors);
  }
  const detail = typeof body.detail === 'string' ? body.detail : `The server returned an error (${status}).`;
  if (typeof body.field === 'string') fieldErrors[body.field] = detail;
  return new ApiError(detail, status, typeof body.code === 'string' ? body.code : undefined, fieldErrors);
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, timeoutMs = 60_000 } = options;
  const token = tokenStore.get();
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Token ${token}`;

  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  let payload: unknown = null;
  try {
    response = await fetch(`${__API_BASE_URL__}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const text = await response.text();
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        if (response.ok) throw new Error('Invalid JSON');
      }
    }
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }

  if (!response.ok) {
    const error = toApiError(response.status, payload);
    // Only react if the failing request used the session that is still current.
    if (response.status === 401 && token && token === tokenStore.get()) {
      handlers.onUnauthorized(error.message);
    }
    if (response.status === 403) handlers.onForbidden();
    throw error;
  }
  return payload as T;
}
