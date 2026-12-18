// M2 US-4 / T-7 (docs/specs/modulos/M2-acceso-roles.md). Invitation create and accept, both audited (T-6 rule).
// Production only: invitations are Postgres rows, and dev auth has no Better Auth user to accept them.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { auth, emailSender } from "../auth/auth.ts";
import { ROLE_LABEL_ES_CO, Role, type RoleId } from "../auth/roles.ts";
import { env } from "../env.ts";
import { db } from "../db/client.ts";
import { isUniqueViolation } from "../db/pg-errors.ts";
import { coproperties, memberships, membershipInvitations, persons, unitMemberships, units } from "../db/schema.ts";
import { acceptInvitationBodySchema, batchByUnitInvitationsBodySchema, createInvitationBodySchema, type BatchByUnitInvitationsResponse } from "@gestiaph/contracts/tenant";
import type { TenantContext } from "./types.ts";
import { clientIp, recordAccessAudit } from "./audit.ts";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "./auth-dev.ts";
import { errorResponse } from "./errors.ts";
import { requireTenantContext } from "./guard.ts";
import { withTenantContext } from "./rls.ts";
import { logError } from "../observability/logger.ts";

// Invitation validity: 7 days from creation.
export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * POST /v1/memberships/invitations. Caller must be admin_ph in the active coproperty (X-Coproperty-Id).
 * The accept link is e-mailed to the invitee; the response also returns the raw token once.
 * Only its SHA-256 hash is stored. A failed delivery marks the invitation expired, so none stays pending unsent.
 */
type InsertedInvitation = {
  kind: "created";
  id: string;
  token: string;
  expiresAt: Date;
  displayName: string;
};
type InsertInvitationOutcome = InsertedInvitation | { kind: "coproperty_missing" } | { kind: "pending" };

/**
 * Inserts one pending invitation (sweeping that e-mail's expired pendings first) and audits it, in one
 * tenant transaction. A live pending invitation for the e-mail answers { kind: "pending" } instead of
 * throwing, so the batch-by-unit loop can skip that person and continue with the next unit.
 */
async function insertInvitation(
  req: Request,
  ctx: TenantContext,
  email: string,
  roles: RoleId[],
): Promise<InsertInvitationOutcome> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
  try {
    const created = await withTenantContext(
      { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
      async (tx) => {
        const [co] = await tx
          .select({ countryCode: coproperties.countryCode, displayName: coproperties.displayName })
          .from(coproperties)
          .where(eq(coproperties.id, ctx.copropertyId))
          .limit(1);
        if (!co) return null;

        // Pending invitations past expiry stop counting against the one-pending-per-email partial index.
        await tx
          .update(membershipInvitations)
          .set({ status: "expired" })
          .where(
            and(
              eq(membershipInvitations.email, email),
              eq(membershipInvitations.status, "pending"),
              lt(membershipInvitations.expiresAt, now),
            ),
          );

        const [inv] = await tx
          .insert(membershipInvitations)
          .values({
            copropertyId: ctx.copropertyId,
            managementCompanyId: ctx.managementCompanyId,
            email,
            roles,
            tokenHash: hashInvitationToken(token),
            expiresAt,
            createdBy: ctx.userId,
          })
          .returning({ id: membershipInvitations.id });
        if (!inv) throw new Error("insert returned no row");

        await recordAccessAudit(tx, {
          userId: ctx.userId,
          copropertyId: ctx.copropertyId,
          countryCode: co.countryCode,
          action: "invitation.create",
          ip: clientIp(req),
        });
        return { id: inv.id, displayName: co.displayName };
      },
    );
    if (!created) return { kind: "coproperty_missing" };
    return { kind: "created", id: created.id, token, expiresAt, displayName: created.displayName };
  } catch (err) {
    // Partial unique index membership_invitation_pending_email_uidx: a live pending invitation exists.
    if (isUniqueViolation(err)) return { kind: "pending" };
    throw err;
  }
}

/** Sends the invitation e-mail; on failure the invitation is expired so none stays pending unsent. */
async function sendInvitationEmail(
  ctx: TenantContext,
  created: InsertedInvitation,
  email: string,
  roles: RoleId[],
): Promise<boolean> {
  const invitationUrl = `${env.WEB_ORIGIN}/invitacion?token=${encodeURIComponent(created.token)}`;
  const roleLabels = roles.map((role) => ROLE_LABEL_ES_CO[role]).join(", ");
  const expiryLabel = created.expiresAt.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  });
  try {
    await emailSender.sendInvitationEmail({
      to: email,
      subject: `Lo invitaron a ${created.displayName} — GestiaPH`,
      text: `Hola,\n\nLo invitaron a ${created.displayName} con el rol de ${roleLabels}.\n\nPara aceptar la invitación, abra este enlace e inicie sesión con este mismo correo:\n${invitationUrl}\n\nLa invitación vence el ${expiryLabel}. Si no esperaba este mensaje, puede ignorarlo.`,
      invitationUrl,
    });
    return true;
  } catch (err) {
    await withTenantContext(
      { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
      async (tx) => {
        await tx.update(membershipInvitations).set({ status: "expired" }).where(eq(membershipInvitations.id, created.id));
      },
    );
    logError("invitation_email_failed", { invitation_id: created.id }, err);
    return false;
  }
}

export async function handleCreateInvitation(req: Request): Promise<Response> {
  // Tenant guard and role check first: missing credentials are 401 and a wrong role is 403 before the dev-auth refusal.
  const ctx = await requireTenantContext(req);
  if (ctx instanceof Response) return ctx;
  if (!ctx.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  if (isDevAuthEnabled()) return errorResponse("devAuthUnsupported");

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = createInvitationBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("validationFailed");
  const email = parsed.data.email;
  const roles = [...new Set(parsed.data.roles)] as RoleId[];

  const created = await insertInvitation(req, ctx, email, roles);
  if (created.kind === "coproperty_missing") return errorResponse("copropertyNotFound");
  if (created.kind === "pending") return errorResponse("invitationPending");

  if (!(await sendInvitationEmail(ctx, created, email, roles))) {
    return errorResponse("invitationEmailFailed");
  }
  return Response.json(
    { id: created.id, email, roles, expires_at: created.expiresAt.toISOString(), invitation_token: created.token },
    { status: 201 },
  );
}

/**
 * POST /v1/memberships/invitations/batch-by-unit { unit_ids } (RF-117). admin_ph only. Invites every
 * person with an active unit_membership in the named units: the invitation role is that membership's
 * role (residente|copropietario). Persons without an e-mail, already members, already pending, or
 * repeated inside the batch are skipped per item and named in the result; a failed e-mail delivery
 * expires that invitation and counts as failed. Tokens never leave in the batch response (e-mail only).
 */
export async function handleCreateBatchInvitationsByUnit(req: Request): Promise<Response> {
  // Tenant guard first: a missing or malformed X-Coproperty-Id is 400 and a foreign coproperty is 403 before the dev-auth refusal.
  const ctx = await requireTenantContext(req);
  if (ctx instanceof Response) return ctx;
  if (isDevAuthEnabled()) return errorResponse("devAuthUnsupported");
  if (!ctx.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = batchByUnitInvitationsBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("validationFailed");
  const unitIds = [...new Set(parsed.data.unit_ids)];

  const people = await withTenantContext(
    { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
    async (tx) => {
      const rows = await tx
        .select({
          unitId: units.id,
          unitCode: units.unitCode,
          email: persons.email,
          personUserId: persons.userId,
          role: unitMemberships.role,
        })
        .from(unitMemberships)
        .innerJoin(units, eq(units.id, unitMemberships.unitId))
        .innerJoin(persons, eq(persons.id, unitMemberships.personId))
        .where(
          and(
            eq(unitMemberships.copropertyId, ctx.copropertyId),
            sql`${unitMemberships.unitId} in (${sql.join(unitIds.map((id) => sql`${id}`), sql`, `)})`,
            sql`${unitMemberships.validTo} is null`,
          ),
        )
        .orderBy(units.unitCode, persons.fullName);
      // Memberships of the candidate users, to skip people who are already in (accept would 409 anyway).
      const memberUserIds = new Set<string>();
      for (const row of rows) {
        if (!row.personUserId) continue;
        const [member] = await tx
          .select({ userId: memberships.userId })
          .from(memberships)
          .where(and(eq(memberships.userId, row.personUserId), eq(memberships.copropertyId, ctx.copropertyId)))
          .limit(1);
        if (member) memberUserIds.add(row.personUserId);
      }
      return rows.map((row) => ({ ...row, alreadyMember: row.personUserId !== null && memberUserIds.has(row.personUserId) }));
    },
  );

  const results: BatchByUnitInvitationsResponse["results"] = [];
  const seenEmails = new Set<string>();
  for (const person of people) {
    const role = person.role === "copropietario" ? "copropietario" : "residente";
    const email = person.email?.trim().toLowerCase() ? person.email.trim().toLowerCase() : null;
    if (!email) {
      results.push({ unit_id: person.unitId, email: null, role, outcome: "skipped", reason: "no_email" });
      continue;
    }
    if (seenEmails.has(email)) {
      results.push({ unit_id: person.unitId, email, role, outcome: "skipped", reason: "duplicate_in_batch" });
      continue;
    }
    seenEmails.add(email);
    if (person.alreadyMember) {
      results.push({ unit_id: person.unitId, email, role, outcome: "skipped", reason: "already_member" });
      continue;
    }
    const created = await insertInvitation(req, ctx, email, [role]);
    if (created.kind === "pending") {
      results.push({ unit_id: person.unitId, email, role, outcome: "skipped", reason: "invitation_pending" });
      continue;
    }
    if (created.kind === "coproperty_missing") return errorResponse("copropertyNotFound");
    const sent = await sendInvitationEmail(ctx, created, email, [role]);
    results.push(
      sent
        ? { unit_id: person.unitId, email, role, outcome: "invited" }
        : { unit_id: person.unitId, email, role, outcome: "failed", reason: "email_failed" },
    );
  }

  return Response.json({
    results,
    summary: {
      invited: results.filter((r) => r.outcome === "invited").length,
      skipped: results.filter((r) => r.outcome === "skipped").length,
      failed: results.filter((r) => r.outcome === "failed").length,
    },
  } satisfies BatchByUnitInvitationsResponse);
}

/**
 * POST /v1/memberships/invitations/accept. Requires a Better Auth session whose e-mail is verified (D-3) and equals the
 * invitation's e-mail. The token is looked up through membership_invitation_by_token (SECURITY DEFINER, because no
 * tenant context exists yet). Accept, membership insert and audit row run in one tenant transaction: any failure
 * rolls back, leaving the invitation pending.
 */
export async function handleAcceptInvitation(req: Request): Promise<Response> {
  // Dev auth has no Better Auth user to accept with: a missing dev credential is 401, any dev user is 501.
  if (isDevAuthEnabled()) {
    const userOrErr = resolveUserIdFromRequest(req);
    if (userOrErr instanceof Response) return userOrErr;
    return errorResponse("devAuthUnsupported");
  }

  const session = await auth.api.getSession({ headers: req.headers, query: { disableCookieCache: true } });
  if (!session?.user) return errorResponse("unauthenticated");

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = acceptInvitationBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("validationFailed");

  if (!session.user.emailVerified) return errorResponse("emailNotVerified");

  const tokenHash = hashInvitationToken(parsed.data.token);
  const [row] = await db.execute<{
    id: string;
    coproperty_id: string;
    management_company_id: string;
    email: string;
    status: string;
    expires_at: Date | string;
  }>(
    sql`select id, coproperty_id, management_company_id, email, status, expires_at
          from membership_invitation_by_token(${tokenHash})`,
  );
  if (!row) return errorResponse("invitationNotFound");
  // Wrong identity gets the same answer as an unknown token, so the response does not reveal that the token exists.
  if (session.user.email.trim().toLowerCase() !== row.email) return errorResponse("invitationNotFound");
  if (row.status === "expired") return errorResponse("invitationExpired");
  if (row.status !== "pending") return errorResponse("invitationNotPending");

  const now = new Date();
  if (new Date(row.expires_at).getTime() <= now.getTime()) return errorResponse("invitationExpired");

  const userId = session.user.id;
  try {
    const outcome = await withTenantContext(
      { userId, copropertyId: row.coproperty_id, managementCompanyId: row.management_company_id },
      async (tx) => {
        const [accepted] = await tx
          .update(membershipInvitations)
          .set({ status: "accepted", acceptedBy: userId, acceptedAt: now })
          .where(
            and(
              eq(membershipInvitations.id, row.id),
              eq(membershipInvitations.status, "pending"),
              gt(membershipInvitations.expiresAt, now),
            ),
          )
          .returning({ roles: membershipInvitations.roles });
        if (!accepted) return { kind: "not_pending" as const };

        // Duplicate membership raises unique_violation (memberships PK); the whole transaction rolls back.
        await tx.insert(memberships).values({
          userId,
          copropertyId: row.coproperty_id,
          managementCompanyId: row.management_company_id,
          roles: accepted.roles,
        });

        // M65 §2: a resident who accepts links to the person row of the same coproperty with the same verified email.
        // The identity check above (session email == invitation email, verified) makes this link trustworthy.
        // No person row for that email: nothing is linked, and the resident side of calls stays closed.
        if (accepted.roles.some((r) => r === "residente" || r === "copropietario")) {
          await tx.execute(sql`
            update person set user_id = ${userId}
             where id = (
               select id from person
                where coproperty_id = ${row.coproperty_id}
                  and lower(email) = ${row.email}
                  and user_id is null
                limit 1
             )`);
        }

        const [co] = await tx
          .select({ countryCode: coproperties.countryCode })
          .from(coproperties)
          .where(eq(coproperties.id, row.coproperty_id))
          .limit(1);
        if (!co) throw new Error(`coproperty ${row.coproperty_id} missing for accepted invitation ${row.id}`);

        await recordAccessAudit(tx, {
          userId,
          copropertyId: row.coproperty_id,
          countryCode: co.countryCode,
          action: "invitation.accept",
          ip: clientIp(req),
        });
        return { kind: "ok" as const, roles: accepted.roles };
      },
    );
    if (outcome.kind === "not_pending") return errorResponse("invitationNotPending");
    return Response.json({ coproperty_id: row.coproperty_id, roles: outcome.roles }, { status: 201 });
  } catch (err) {
    if (isUniqueViolation(err)) return errorResponse("membershipExists");
    throw err;
  }
}
