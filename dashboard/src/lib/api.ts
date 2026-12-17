import type { ApiError } from "@rentsathi/shared";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";

export class ApiRequestError extends Error {
  constructor(public status: number, public body: ApiError | null) {
    super(body?.message ?? `Request failed (${status})`);
  }
}

/** All requests use the HttpOnly session cookie; nothing auth-related is kept in browser storage. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const timeout = init?.method && init.method !== "GET" ? undefined : AbortSignal.timeout(10000);
  const signal = timeout && init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout ?? init?.signal;
  const res = await fetch(`${API_URL}${path}`, {
    signal,
    ...init,
    credentials: "include",
    headers,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiRequestError(res.status, body);
  return body as T;
}
