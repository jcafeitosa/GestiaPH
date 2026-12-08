import { devAuthHeaders } from "./dev-session.ts";

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: devAuthHeaders() });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message ?? res.statusText);
  }
  return (await res.json()) as T;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    headers: {
      ...devAuthHeaders(),
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(err.message ?? res.statusText);
  }
  return (await res.json()) as T;
}