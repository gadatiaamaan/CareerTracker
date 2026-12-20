/**
 * Shared HTTP helper for every API module.
 *
 * By default the app calls `/api` on its own origin: the Vite dev server proxies it to the backend, and in a
 * hosted deployment the backend serves the frontend itself. Set VITE_API_BASE_URL (e.g. in frontend/.env.local)
 * only when the API lives on a different origin.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api';

/** The public demo answers API calls in the browser (src/demo). False in every other build. */
export const BROWSER_DEMO = import.meta.env.VITE_DEMO === 'true';

/** Fired when the API answers 401, so the app can show the sign-in page. */
export const UNAUTHORIZED_EVENT = 'mycareertrack:unauthorized';

/** Error thrown for non-2xx responses; `message` carries the backend's explanation when available. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

/** Builds a URL from a path, skipping null/undefined/empty query values. Works with relative and absolute bases. */
export function apiUrl(path: string, query?: Query): string {
  const url = new URL(`${API_BASE_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value != null && value !== '') url.searchParams.set(key, String(value));
  }
  return url.toString();
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Query;
  /** Sent as JSON, or as-is for `FormData` (file uploads). */
  body?: unknown;
  /** Used when the backend gives no message of its own. */
  errorMessage: string;
}

async function sendToDemo(path: string, { method = 'GET', query, body }: RequestOptions): Promise<Response> {
  const { handleDemoRequest } = await import('@/demo');
  const copy = body instanceof FormData ? body : body && JSON.parse(JSON.stringify(body));
  return handleDemoRequest({ method, path, query: new URL(apiUrl(path, query)).searchParams, body: copy });
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', query, body, errorMessage } = options;
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = BROWSER_DEMO ? await sendToDemo(path, options) : await fetch(apiUrl(path, query), {
      method,
      credentials: 'include',
      headers: body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Could not reach the server. Is the backend running?');
  }

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    const data = (await res.json().catch(() => null)) as { message?: string } | null;
    // A proxy in front of the API answers without a JSON message.
    const timedOut = res.status === 502 || res.status === 504;
    throw new ApiError(res.status, data?.message || (timedOut
      ? 'The server took too long to answer. Wait a moment, then refresh to see whether it finished.'
      : errorMessage));
  }
  return res;
}

export async function request<T>(path: string, options: RequestOptions): Promise<T> {
  const res = await send(path, options);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Downloads a file response (e.g. a CSV export) using the name the server suggests. */
export async function download(path: string, options: RequestOptions, fallbackName: string): Promise<void> {
  const res = await send(path, options);
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const name = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Message to show the user for any thrown value. */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
