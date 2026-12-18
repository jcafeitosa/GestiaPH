/**
 * M33 SAC L0 desk on the platform side (#304). This is the only L0 door: every read runs inside the audited
 * platform support session (the single L0 mechanism), and PII is masked unless the session is break-glass and the
 * caller holds the support_break_glass grant. Tier separation is enforced here and in the tenant routes: L0 is
 * served only by this platform queue, L1/L2 only by the tenant routes.
 */
import { and, eq, inArray, sql } from "drizzle-orm";
import { coproperties, platformRoleGrants, sacTicket } from "../../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { isUuidV4 } from "../../tenant/auth-dev.ts";
import { setTenantScope, enterTenantContext, type DbTx } from "../../tenant/rls.ts";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";
import { maskDocument, maskEmail, maskPhone, SAC_TIERS, type SacTier } from "../operations/sac-policy.ts";

/** Audited read stream of one platform user: every full-PII read appends an event here (ADR-024). */
export const BREAK_GLASS_READ = "access.break_glass.read.v1";

function platformError(code: string, message: string, status: number): Response {
  return Response.json({ error: code, message }, { status });
}

type PlatformAccess = { userId: string; grants: string[]; fullPii: boolean };

/** The caller's platform grants and whether the active session on the coproperty is break-glass. */
async function platformAccess(tx: DbTx, userId: string, copropertyId: string): Promise<PlatformAccess | null> {
  const active = (await tx.execute(sql`
    select break_glass from platform_support_session
    where operator_user_id = ${userId} and coproperty_id = ${copropertyId}::uuid and expires_at > now()
    order by started_at desc limit 1
  `)) as unknown as { break_glass: boolean }[];
  if (active.length === 0) return null;
  const grants = ((await tx
    .select({ role: platformRoleGrants.role })
    .from(platformRoleGrants)
    .where(eq(platformRoleGrants.userId, userId))) as { role: string }[]).map((g) => g.role);
  const fullPii = grants.includes(Role.SUPPORT_BREAK_GLASS) && active[0]?.break_glass === true;
  return { userId, grants, fullPii };
}

/** Masks contact and document patterns of free text; ids are masked separately. */
export function redactPii(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (m) => maskEmail(m))
    .replace(/\+\d[\d\s().-]{6,}\d/g, (m) => maskPhone(m))
    .replace(/\b\d{6,12}\b/g, (m) => maskDocument(m));
}

function maskId(id: string | null): string | null {
  if (id === null) return null;
  if (id.length <= 4) return "*".repeat(id.length);
  return `${"*".repeat(Math.min(id.length - 4, 8))}${id.slice(-4)}`;
}

export type TicketRow = typeof sacTicket.$inferSelect;

/** The L0 view of a ticket: fields of the desk, with PII masked unless the break-glass session allows it.
 * Exported so the masked-vs-full behavior can be asserted without a database (RF-143 / #415). */
export function l0Ticket(row: TicketRow, fullPii: boolean) {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    tier: row.tier,
    status: row.status,
    priority: row.priority,
    subject: fullPii ? row.subject : redactPii(row.subject),
    requester_user_id: fullPii ? row.requesterUserId : maskId(row.requesterUserId),
    assignee_user_id: fullPii ? row.assigneeUserId : maskId(row.assigneeUserId),
    opened_at: row.openedAt.toISOString(),
    first_response_due_at: row.firstResponseDueAt?.toISOString() ?? null,
    resolution_due_at: row.resolutionDueAt?.toISOString() ?? null,
    pii: fullPii ? "full" : "masked",
  };
}

/** Appends the break-glass read to the actor's access stream with ids only (never PII). */
async function auditBreakGlassRead(tx: DbTx, access: PlatformAccess, copropertyId: string, ticketId: string): Promise<void> {
  if (!access.fullPii) return;
  const [co] = await tx
    .select({ countryCode: coproperties.countryCode, managementCompanyId: coproperties.managementCompanyId })
    .from(coproperties)
    .where(eq(coproperties.id, copropertyId))
    .limit(1);
  if (!co) return;
  // ADR-036: tenant GUCs are set through the middleware helpers, never by a handler.
  await enterTenantContext(tx, { userId: access.userId, copropertyId, managementCompanyId: co.managementCompanyId });
  const streamId = `access:${access.userId}`;
  await appendEvents(tx, {
    copropertyId,
    countryCode: co.countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, copropertyId, streamId),
    events: [
      {
        type: BREAK_GLASS_READ,
        payload: { ticket_id: ticketId, tier: "L0" },
        actorUserId: access.userId,
      },
    ],
  });
}

/**
 * GET /v1/platform/sac/tickets?coproperty_id=...&tier=L0
 * L0 queue of one client, inside an active support session. A platform role can only view L0 (sac-policy
 * TIER_VIEWERS), so asking for another tier is 403 instead of silently returning nothing.
 */
export function handleListPlatformSacTickets(request: Request): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT], async (tx, operator) => {
    const url = new URL(request.url);
    const copropertyId = url.searchParams.get("coproperty_id") ?? "";
    if (!isUuidV4(copropertyId)) {
      return platformError("invalid_coproperty_id", "coproperty_id debe ser un UUID v4.", 400);
    }
    const tier = (url.searchParams.get("tier") ?? "L0") as SacTier;
    if (!(SAC_TIERS as readonly string[]).includes(tier)) {
      return platformError("invalid_tier", "tier debe ser L0, L1 o L2.", 400);
    }
    const access = await platformAccess(tx, operator.userId, copropertyId);
    if (!access) {
      return platformError("support_session_required", "Se requiere una sesión de soporte activa para esta copropiedad.", 403);
    }
    if (!access.grants.includes(Role.PLATFORM_OPERATOR) && !access.grants.includes(Role.PLATFORM_SUPPORT)) {
      return platformError("forbidden_role", "El rol no tiene acceso a la mesa L0.", 403);
    }
    if (tier !== "L0") {
      return platformError("forbidden_tier", "La mesa de plataforma atiende solo el nivel L0.", 403);
    }

    const [co] = await tx
      .select({ managementCompanyId: coproperties.managementCompanyId })
      .from(coproperties)
      .where(eq(coproperties.id, copropertyId))
      .limit(1);
    await setTenantScope(tx, {
      userId: operator.userId,
      copropertyId,
      managementCompanyId: co?.managementCompanyId ?? "",
    });
    const rows = await tx
      .select()
      .from(sacTicket)
      .where(and(eq(sacTicket.copropertyId, copropertyId), inArray(sacTicket.tier, ["L0"])))
      .orderBy(sacTicket.openedAt, sacTicket.id);
    return Response.json({ tier: "L0", items: rows.map((r) => l0Ticket(r, access.fullPii)) });
  });
}

/**
 * GET /v1/platform/sac/tickets/:id
 * One L0 ticket. The support-session policy resolves the coproperty by row, so the caller never supplies it; a
 * ticket outside an active session reads as not found. Another tier answers 404, the same as a missing ticket.
 */
export function handleGetPlatformSacTicket(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, [Role.PLATFORM_OPERATOR, Role.PLATFORM_SUPPORT], async (tx, operator) => {
    const notFound = () => platformError("sac_ticket_not_found", "Ticket no encontrado.", 404);
    if (id.length < 1 || id.length > 200) return notFound();
    const rows = await tx
      .select()
      .from(sacTicket)
      .where(eq(sacTicket.id, id))
      .limit(2);
    const row = rows[0];
    if (!row || rows.length > 1) return notFound();
    const access = await platformAccess(tx, operator.userId, row.copropertyId);
    if (!access) return notFound();
    if (row.tier !== "L0") return notFound();
    await auditBreakGlassRead(tx, access, row.copropertyId, row.id);
    return Response.json({ ticket: l0Ticket(row, access.fullPii) });
  });
}
