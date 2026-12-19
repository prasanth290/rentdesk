import { shrinkForm, shrinkImage } from "./shrinkImage.js";
const BASE = "/api";

/** Fired when the server says the session is gone; the auth store listens and shows the login page. */
export const AUTH_EXPIRED_EVENT = "auth:expired";

async function fail(res: Response, fallback: string, path: string): Promise<never> {
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  throw new ApiError(body.error ?? `${fallback}: ${res.status}`, res.status);
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) await fail(res, "Request failed", path);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: "POST", body: data === undefined ? undefined : JSON.stringify(data) }),
  put: <T>(path: string, data: unknown) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(data) }),
  patch: <T>(path: string, data: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(data) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload: async <T>(path: string, file: File, fieldName = "image", extra?: Record<string, string>): Promise<T> => {
    const form = new FormData();
    // Text fields first so multer has them in req.body when it handles the file.
    for (const [k, v] of Object.entries(extra ?? {})) form.append(k, v);
    form.append(fieldName, await shrinkImage(file));
    const res = await fetch(`${BASE}${path}`, { method: "POST", body: form });
    if (!res.ok) await fail(res, "Upload failed", path);
    return res.json() as Promise<T>;
  },
  /** POST a prepared multipart form (several files plus text fields). */
  form: async <T>(path: string, form: FormData): Promise<T> => {
    const res = await fetch(`${BASE}${path}`, { method: "POST", body: await shrinkForm(form) });
    if (!res.ok) await fail(res, "Upload failed", path);
    return res.json() as Promise<T>;
  },
};

export function buildQuery<T extends object>(params: T): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      for (const v of value) search.append(key, v);
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}
