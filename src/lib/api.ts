const BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000"
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
let cooldownUntil = 0;
let csrf: { token: string; expires: number } | undefined;
let pendingCsrf: Promise<string> | undefined;
let csrfGeneration = 0;
export function clearCsrfToken() {
  csrfGeneration++;
  csrf = undefined;
  pendingCsrf = undefined;
}
async function getCsrfToken(): Promise<string> {
  if (csrf && csrf.expires > Date.now() + 5_000) return csrf.token;
  if (pendingCsrf) return pendingCsrf;
  const generation = csrfGeneration;
  const pending = (async () => {
    const response = await request('/auth/csrf');
    const data = await response.json();
    if (generation !== csrfGeneration) throw new ApiError(403, 'Your session changed. Please try again.', 'CSRF_INVALID');
    const expires = Date.parse(data.expiresAt);
    if (typeof data.csrfToken !== 'string' || !/^v1\.\d{10}\.[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]{43}$/.test(data.csrfToken) || !Number.isFinite(expires) || expires <= Date.now() + 5_000) {
      throw new Error('Unable to establish a secure session. Please try again.');
    }
    csrf = { token: data.csrfToken, expires };
    return csrf.token;
  })();
  pendingCsrf = pending;
  try { return await pending; }
  finally { if (pendingCsrf === pending) pendingCsrf = undefined; }
}
export async function request(path: string, init: RequestInit = {}) {
  if (Date.now() < cooldownUntil)
    throw new ApiError(
      429,
      `Too many requests. Try again in ${Math.ceil((cooldownUntil - Date.now()) / 1000)} seconds.`,
    );
  const headers = new Headers(init.headers);
  const method = (init.method ?? 'GET').toUpperCase();
  const needsCsrf = !['GET', 'HEAD', 'OPTIONS'].includes(method) || (method === 'GET' && /^\/documents\/[^/?]+\/(content|download)(?:\?|$)/.test(path));
  headers.delete('X-CSRF-Protection');
  headers.delete('X-CSRF-Token');
  if (needsCsrf) headers.set('X-CSRF-Token', await getCsrfToken());
  if (init.body instanceof FormData) headers.delete("Content-Type");
  else if (typeof init.body === "string")
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Unable to reach the service. Check your connection and that the API is running.",
    );
  }
  if (!response.ok) {
    if (response.status === 429) cooldownUntil = Date.now() + 60_000;
    const body = await response.json().catch(() => null);
    const message =
      response.status >= 500
        ? "The service is temporarily unavailable. Please try again later."
        : Array.isArray(body?.message)
          ? body.message.join("; ")
          : (body?.message ?? `Request failed (${response.status})`);
    if (response.status === 401 || body?.code === 'CSRF_INVALID') clearCsrfToken();
    throw new ApiError(response.status, message, body?.code);
  }
  if (method === 'POST' && ['/auth/login', '/auth/register', '/auth/logout'].includes(path)) clearCsrfToken();
  return response;
}
export async function apiJSON<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await request(path, init);
  return response.status === 204 || init.method === "HEAD"
    ? (undefined as T)
    : response.json();
}
export async function apiBlob(path: string) {
  return (await request(path)).blob();
}
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
