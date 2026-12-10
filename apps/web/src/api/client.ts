import { getActiveCopropertyId } from "../auth/active-coproperty.ts";
import { esCO } from "../locales/es-CO.ts";
import { devAuthHeaders } from "./dev-session.ts";

function requestHeaders(): Record<string, string> {
  const copropertyId = getActiveCopropertyId();
  return {
    ...devAuthHeaders(),
    ...(copropertyId ? { "X-Coproperty-Id": copropertyId } : {}),
  };
}

// Better Auth session cookie is sent automatically (same origin, see nginx /api/auth/).
export async function apiGet(path: string): Promise<unknown> {
  const res = await fetch(path, {
    headers: { Accept: "application/json", ...requestHeaders() },
  });
  ensureOk(res);
  return res.json();
}

export async function apiPost(path: string, body: unknown): Promise<void> {
  const res = await fetch(path, {
    method: "POST",
    headers: { ...requestHeaders(), "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  ensureOk(res);
}

// Server messages are not shown: the UI always uses es-CO copy.
function ensureOk(res: Response): void {
  if (!res.ok) throw new Error(esCO.common.genericError);
}
