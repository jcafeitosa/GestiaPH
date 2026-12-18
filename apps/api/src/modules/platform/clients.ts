/**
 * M59 Administración de clientes (L0): GestiaPH customer accounts (management companies and coproperties).
 * Reads are open to every L0 role; suspend and reactivate are platform_operator only, and every
 * status change writes one append-only history row in the same transaction (RN-1).
 * Platform data only: rows hold ids and status, never tenant fields.
 */
import { sql } from "drizzle-orm";
import { ACCOUNT_KINDS, ACCOUNT_STATUSES, type AccountStatus } from "@gestiaph/contracts/platform-ops";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";
import type { DbTx } from "../../tenant/rls.ts";

const READ_ROLES = [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_FINANCE, Role.PLATFORM_COMPLIANCE];
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const REASON_MIN = 10;
const REASON_MAX = 500;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export { ACCOUNT_KINDS, ACCOUNT_STATUSES };
export type { AccountStatus };

export const CLIENT_EXPORT_FIELDS = ["id", "kind", "ref_id", "status", "plan_code", "country_code", "created_at"] as const;

function err(code: string, message: string, status: number): Response {
  return Response.json({ error: code, message }, { status });
}

/** Allowlist projection: columns outside CLIENT_EXPORT_FIELDS never leave the API. */
export function toClientRow(row: Record<string, unknown>): Record<(typeof CLIENT_EXPORT_FIELDS)[number], string> {
  const out = {} as Record<(typeof CLIENT_EXPORT_FIELDS)[number], string>;
  for (const field of CLIENT_EXPORT_FIELDS) {
    const value = row[field];
    if (value instanceof Date) out[field] = value.toISOString();
    else out[field] = value === null || value === undefined ? "" : String(value);
  }
  return out;
}

export type ListFilters = { status?: AccountStatus; kind?: (typeof ACCOUNT_KINDS)[number]; limit: number };

/** Parses the list query. Returns an error Response for a bad filter, otherwise the filters. */
export function parseListFilters(url: URL): ListFilters | Response {
  const status = url.searchParams.get("status");
  const kind = url.searchParams.get("kind");
  if (status !== null && !(ACCOUNT_STATUSES as readonly string[]).includes(status)) {
    return err("invalid_status", `status debe ser uno de: ${ACCOUNT_STATUSES.join(", ")}.`, 400);
  }
  if (kind !== null && !(ACCOUNT_KINDS as readonly string[]).includes(kind)) {
    return err("invalid_kind", `kind debe ser uno de: ${ACCOUNT_KINDS.join(", ")}.`, 400);
  }
  const rawLimit = url.searchParams.get("limit");
  const limit = rawLimit === null ? DEFAULT_LIMIT : /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;
  if (!(limit >= 1 && limit <= MAX_LIMIT)) return err("invalid_limit", `limit debe estar entre 1 y ${MAX_LIMIT}.`, 400);
  return {
    status: (status ?? undefined) as AccountStatus | undefined,
    kind: (kind ?? undefined) as ListFilters["kind"],
    limit,
  };
}

/** A status-change reason is required, 10 to 500 characters after trimming (RN-1). */
export function validateReason(raw: unknown): string | Response {
  if (typeof raw !== "string") return err("invalid_reason", "reason es obligatorio.", 422);
  const reason = raw.trim();
  if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
    return err("invalid_reason", `reason debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.`, 422);
  }
  return reason;
}

export function isAccountId(id: string): boolean {
  return UUID_RE.test(id);
}

/** GET /v1/platform/clients?status&kind&limit=50 (newest first). Every L0 role. */
export function handleListClients(request: Request): Promise<Response> {
  return runAsPlatformRole(request, READ_ROLES, async (tx) => {
    const filters = parseListFilters(new URL(request.url));
    if (filters instanceof Response) return filters;
    const rows = await tx.execute(sql`
      select id, kind, ref_id, status, plan_code, country_code, created_at
      from platform_client_account
      where (${filters.status ?? null}::text is null or status = ${filters.status ?? null})
        and (${filters.kind ?? null}::text is null or kind = ${filters.kind ?? null})
      order by created_at desc, id desc
      limit ${filters.limit}
    `);
    return Response.json({ clients: (rows as unknown as Record<string, unknown>[]).map(toClientRow) });
  });
}

/** GET /v1/platform/clients/:id. Every L0 role. 404 when the account does not exist. */
export function handleGetClient(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, READ_ROLES, async (tx) => {
    if (!isAccountId(id)) return err("not_found", "Cliente no encontrado.", 404);
    const rows = await tx.execute(sql`
      select id, kind, ref_id, status, plan_code, country_code, created_at
      from platform_client_account where id = ${id}
    `);
    const [row] = rows as unknown as Record<string, unknown>[];
    if (!row) return err("not_found", "Cliente no encontrado.", 404);
    return Response.json({ client: toClientRow(row) });
  });
}

/**
 * Moves one account from any of `from` to `to` under the operator's grant. The UPDATE only matches when
 * the current status is in `from`, so a stale or repeated request gets 409 and writes nothing. `closed`
 * is terminal: no transition lists it as a source, so a closed account can never leave that state.
 */
async function changeStatus(
  request: Request,
  id: string,
  from: readonly AccountStatus[],
  to: AccountStatus,
): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_OPERATOR], async (tx: DbTx, operator) => {
    if (!isAccountId(id)) return err("not_found", "Cliente no encontrado.", 404);
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return err("invalid_body", "El cuerpo debe ser JSON con reason.", 400);
    }
    const reason = validateReason((body as { reason?: unknown } | null)?.reason);
    if (reason instanceof Response) return reason;

    const before = await tx.execute(sql`select status, kind, ref_id from platform_client_account where id = ${id}`);
    const [current] = before as unknown as { status: string; kind: string; ref_id: string | null }[];
    if (!current) return err("not_found", "Cliente no encontrado.", 404);
    if (!from.includes(current.status as AccountStatus)) {
      return err("invalid_transition", `El cliente está en estado ${current.status}; no se puede pasar a ${to}.`, 409);
    }

    const updated = await tx.execute(sql`
      update platform_client_account set status = ${to}
      where id = ${id} and status in (${sql.join(from.map((s) => sql`${s}`), sql`, `)})
      returning id
    `);
    if ((updated as unknown as unknown[]).length === 0) {
      return err("invalid_transition", `El cliente está en estado ${current.status}; no se puede pasar a ${to}.`, 409);
    }

    await tx.execute(sql`
      insert into platform_account_status_history (account_id, from_status, to_status, reason, actor_id)
      values (${id}, ${current.status}, ${to}, ${reason}, ${operator.userId})
    `);

    // Offboarding (RF-114): entering closing or closed expires every pending membership invitation of the
    // account, so nobody can still join a coproperty on its way out. Suspending does not: it is reversible.
    if (to === "closing" || to === "closed") {
      await tx.execute(sql`
        select app_expire_pending_invitations(
          ${current.kind === "coproperty" ? current.ref_id : null},
          ${current.kind === "management_company" ? current.ref_id : null})
      `);
    }
    return Response.json({ client: { id, status: to } });
  });
}

/** POST /v1/platform/clients/:id/suspend {reason}. platform_operator only. active -> suspended. Blocks tenant use (0148). */
export function handleSuspendClient(request: Request, id: string): Promise<Response> {
  return changeStatus(request, id, ["active"], "suspended");
}

/** POST /v1/platform/clients/:id/reactivate {reason}. platform_operator only. suspended -> active. */
export function handleReactivateClient(request: Request, id: string): Promise<Response> {
  return changeStatus(request, id, ["suspended"], "active");
}

/**
 * POST /v1/platform/clients/:id/begin-closing {reason}. platform_operator only. active|suspended -> closing.
 * Closing starts the offboarding: tenant use is blocked (0148) and pending invitations expire.
 */
export function handleBeginClosingClient(request: Request, id: string): Promise<Response> {
  return changeStatus(request, id, ["active", "suspended"], "closing");
}

/** POST /v1/platform/clients/:id/finish-closing {reason}. platform_operator only. closing -> closed (terminal). */
export function handleFinishClosingClient(request: Request, id: string): Promise<Response> {
  return changeStatus(request, id, ["closing"], "closed");
}
