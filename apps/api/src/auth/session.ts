import { Elysia } from "elysia";
import { auth } from "./auth.ts";

type SessionResult = Awaited<ReturnType<typeof auth.api.getSession>>;

/**
 * Per-request session memo (#288/#353): the Better Auth session is resolved once per HTTP request and shared by
 * the route auth, the tenant guard and any handler that asks again. Keyed by the Request object itself
 * (WeakMap), so it dies with the request and never serves a later one. A rejected lookup is evicted, so the next
 * caller retries instead of reusing the failure. Tenant routes resolve it BEFORE opening their transaction
 * (runTenantRequestTx in tenant/request-tx.ts), so no tenant-pool connection is held while the auth pool answers.
 */
const sessionByRequest = new WeakMap<Request, Promise<SessionResult>>();

export function getSessionForRequest(request: Request): Promise<SessionResult> {
  const cached = sessionByRequest.get(request);
  if (cached) return cached;
  // disableCookieCache: a revoked session must be rejected at once, not after the cookie cache's 5 min maxAge.
  const pending = auth.api
    .getSession({ headers: request.headers, query: { disableCookieCache: true } })
    .catch((error) => {
      sessionByRequest.delete(request);
      throw error;
    });
  sessionByRequest.set(request, pending);
  return pending;
}

/** Warms the per-request session cache without failing the request: the caller's own lookup reports any error. */
export async function prefetchSession(request: Request): Promise<void> {
  try {
    await getSessionForRequest(request);
  } catch {
    // Evicted above; the handler re-resolves and surfaces the failure as before.
  }
}

export const authMacro = new Elysia({ name: "auth-macro" }).macro({
  auth: {
    async resolve({ status, request }) {
      const session = await getSessionForRequest(request);
      if (!session) return status(401, { error: "unauthenticated", message: "Inicia sesión para continuar." });
      return { user: session.user, session: session.session };
    },
  },
});
