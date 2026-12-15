/** Thin fetch wrapper. The session lives in an httpOnly cookie, so every call sends credentials. */

const BASE_URL = '/api';

type Listener = () => void;
const unauthorizedListeners = new Set<Listener>();

/**
 * Called whenever the API answers 401 (session expired, idle timeout, signed out elsewhere).
 * AuthProvider uses it to clear the user, which sends them to the login page.
 */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    ...init,
    headers: {
      // A FormData body sets its own multipart Content-Type (with the boundary).
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    if (res.status === 401) unauthorizedListeners.forEach((listener) => listener());
    const body: unknown = await res.json().catch(() => undefined);
    // NestJS errors: { statusCode, message: string | string[], error }
    const raw = (body as { message?: string | string[] } | undefined)?.message;
    const message = Array.isArray(raw) ? raw.join(', ') : (raw ?? res.statusText);
    throw new ApiError(res.status, message, body);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const withBody = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, withBody('POST', body)),
  put: <T>(path: string, body?: unknown) => request<T>(path, withBody('PUT', body)),
  patch: <T>(path: string, body?: unknown) => request<T>(path, withBody('PATCH', body)),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  /** multipart/form-data upload. */
  postForm: <T>(path: string, form: FormData) => request<T>(path, { method: 'POST', body: form }),
};

/** URL for a file the API streams after its own access check (same origin, so the cookie is sent). */
export const apiUrl = (path: string) => `${BASE_URL}${path}`;
