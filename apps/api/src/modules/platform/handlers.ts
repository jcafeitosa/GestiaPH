import { randomUUID } from "node:crypto";
import { asc, count, eq, sql } from "drizzle-orm";
import { coproperties, eventStore } from "../../db/schema.ts";
import { appendEvents, StreamVersionConflictError } from "../../events/event-store.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { setTenantScope, type DbTx } from "../../tenant/rls.ts";
import { runAsPlatformRole } from "./guard.ts";
import { Role } from "../../auth/roles.ts";
import { maskEmail, maskName } from "./mask.ts";
import { supportSessionExpiresAt } from "./support-session.ts";

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;
const REASON_MIN_LENGTH = 10;
const REASON_MAX_LENGTH = 500;

/** Support sessions are personal-data access, so they are recorded in the event store (ADR-024). */
export const SUPPORT_SESSION_STARTED = "access.support_session.started.v1";

function platformError(code: string, message: string, status: number): Response {
  return Response.json({ error: code, message }, { status });
}

/**
 * GET /v1/platform/coproperties?country_code=CO&limit=50
 * Coproperty metadata only (no personal data), so the listing writes no event. Whether this
 * listing must be traced is open (G-COMPLIANCE-AUDIT); see the platform module report.
 */
export function handleListPlatformCoproperties(request: Request): Promise<Response> {
  return runAsPlatformRole(
    request,
    [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT, Role.PLATFORM_COMPLIANCE],
    async (tx) => {
    const url = new URL(request.url);
    const countryCode = url.searchParams.get("country_code") ?? "";
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return platformError(
        "invalid_country_code",
        "country_code es obligatorio: código ISO de dos letras en mayúsculas (ej. CO).",
        400,
      );
    }

    const rawLimit = url.searchParams.get("limit");
    const limit = rawLimit === null ? DEFAULT_LIST_LIMIT : /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;
    if (!(limit >= 1 && limit <= MAX_LIST_LIMIT)) {
      return platformError("invalid_limit", `limit debe estar entre 1 y ${MAX_LIST_LIMIT}.`, 400);
    }

    const rows = await tx
      .select({
        id: coproperties.id,
        displayName: coproperties.displayName,
        countryCode: coproperties.countryCode,
        managementCompanyId: coproperties.managementCompanyId,
        createdAt: coproperties.createdAt,
      })
      .from(coproperties)
      .where(eq(coproperties.countryCode, countryCode))
      .orderBy(asc(coproperties.createdAt), asc(coproperties.id))
      .limit(limit);

    return Response.json({
      country_code: countryCode,
      coproperties: rows.map((r) => ({
        id: r.id,
        display_name: r.displayName,
        country_code: r.countryCode,
        management_company_id: r.managementCompanyId,
        created_at: r.createdAt.toISOString(),
      })),
    });
    },
  );
}

type SupportSessionInput = { coproperty_id: string; reason: string };

async function parseSupportSessionBody(request: Request): Promise<SupportSessionInput | Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return platformError("invalid_body", "El cuerpo debe ser JSON.", 400);
  }
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;

  if (typeof body.coproperty_id !== "string" || !isUuidV4(body.coproperty_id)) {
    return platformError("invalid_coproperty_id", "coproperty_id debe ser un UUID v4.", 400);
  }
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < REASON_MIN_LENGTH || reason.length > REASON_MAX_LENGTH) {
    return platformError(
      "invalid_reason",
      `reason debe tener entre ${REASON_MIN_LENGTH} y ${REASON_MAX_LENGTH} caracteres.`,
      400,
    );
  }
  return { coproperty_id: body.coproperty_id, reason };
}

/** Current version of a stream in the active tenant context (RLS limits max() to that coproperty). */
async function currentStreamVersion(tx: DbTx, streamId: string): Promise<number> {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(${eventStore.streamVersion}), 0)` })
    .from(eventStore)
    .where(eq(eventStore.streamId, streamId));
  return Number(row?.max ?? 0);
}

/**
 * POST /v1/platform/support-sessions  { coproperty_id, reason }
 * Starts a support session on one coproperty. The lookup, the tenant scope switch and the
 * `access.support_session.started.v1` event share one transaction: the session exists only if
 * its audit event committed.
 */
export async function handleStartSupportSession(request: Request): Promise<Response> {
  try {
    return await runAsPlatformRole(request, [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT], async (tx, operator) => {
      const input = await parseSupportSessionBody(request);
      if (input instanceof Response) return input;

      const [target] = await tx
        .select({
          id: coproperties.id,
          managementCompanyId: coproperties.managementCompanyId,
          countryCode: coproperties.countryCode,
        })
        .from(coproperties)
        .where(eq(coproperties.id, input.coproperty_id))
        .limit(1);
      if (!target) {
        return platformError("coproperty_not_found", "No existe una copropiedad con ese identificador.", 404);
      }

      await setTenantScope(tx, {
        userId: operator.userId,
        copropertyId: target.id,
        managementCompanyId: target.managementCompanyId,
      });
      const startedAt = new Date();
      const expiresAt = supportSessionExpiresAt(startedAt);
      const streamId = `access:${operator.userId}`;
      // DB-side record (migration 0022): the window is enforced by CHECK and read by platform_support_session_active().
      await tx.execute(sql`
        insert into platform_support_session (operator_user_id, coproperty_id, reason, started_at, expires_at)
        values (${operator.userId}, ${target.id}, ${input.reason}, ${startedAt.toISOString()}, ${expiresAt.toISOString()})
      `);
      await appendEvents(tx, {
        copropertyId: target.id,
        countryCode: target.countryCode,
        streamId,
        expectedVersion: await currentStreamVersion(tx, streamId),
        events: [
          {
            type: SUPPORT_SESSION_STARTED,
            payload: { reason: input.reason, expires_at: expiresAt.toISOString() },
            actorUserId: operator.userId,
            correlationId: randomUUID(),
          },
        ],
      });

      return Response.json(
        {
          support_session: {
            coproperty_id: target.id,
            country_code: target.countryCode,
            reason: input.reason,
            expires_at: expiresAt.toISOString(),
            // Operator identity is masked; the raw e-mail and name never leave the server.
            operator: {
              id: operator.userId,
              name: maskName(operator.name),
              email: maskEmail(operator.email),
            },
          },
        },
        { status: 201 },
      );
    });
  } catch (err) {
    if (err instanceof StreamVersionConflictError) {
      return platformError("stream_version_conflict", "Otra sesión de soporte se registró al mismo tiempo. Reintenta.", 409);
    }
    throw err;
  }
}

/**
 * GET /v1/platform/support-sessions/active?limit=50 (B1.2)
 * The caller's own unexpired sessions, soonest expiry first. RLS already limits SELECT to
 * operator_user_id = app.user_id (0022); the explicit filter keeps the intent if a future
 * policy widens reads (compliance reads the full log through its own route, never this one).
 * Sessions are append-only: there is no end/revoke until a migration adds it, so expiry is
 * the only close. No tenant data is read, so no event is written.
 */
export function handleListActiveSupportSessions(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT], async (tx, operator) => {
    const rawLimit = new URL(request.url).searchParams.get("limit");
    const limit = rawLimit === null ? DEFAULT_LIST_LIMIT : /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;
    if (!(limit >= 1 && limit <= MAX_LIST_LIMIT)) {
      return platformError("invalid_limit", `limit debe estar entre 1 y ${MAX_LIST_LIMIT}.`, 400);
    }
    const rows = await tx.execute(sql`
      select id, operator_user_id, coproperty_id, reason, started_at, expires_at
      from platform_support_session
      where operator_user_id = ${operator.userId}
        and expires_at > now()
      order by expires_at asc, id asc
      limit ${limit}
    `);
    return Response.json({
      support_sessions: (rows as unknown as Record<string, unknown>[]).map((row) => ({
        id: String(row.id),
        operator_user_id: String(row.operator_user_id),
        coproperty_id: String(row.coproperty_id),
        reason: String(row.reason),
        started_at: row.started_at instanceof Date ? row.started_at.toISOString() : String(row.started_at),
        expires_at: row.expires_at instanceof Date ? row.expires_at.toISOString() : String(row.expires_at),
      })),
    });
  });
}

/**
 * GET /v1/platform/finance/coproperties?country_code=CO
 * Count of coproperties per country, for platform_finance (PLAT-15). Reads metadata only through
 * the coproperties_platform_finance_read policy; no tenant table is read.
 */
export function handleFinanceCoproperties(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_FINANCE], async (tx) => {
    const countryCode = new URL(request.url).searchParams.get("country_code") ?? "";
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      return platformError(
        "invalid_country_code",
        "country_code es obligatorio: código ISO de dos letras en mayúsculas (ej. CO).",
        400,
      );
    }
    const [row] = await tx
      .select({ total: count() })
      .from(coproperties)
      .where(eq(coproperties.countryCode, countryCode));
    return Response.json({ country_code: countryCode, coproperties: Number(row?.total ?? 0) });
  });
}
