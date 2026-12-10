// M2 US-4 / T-7 (docs/specs/modulos/M2-acceso-roles.md). Invitation create and accept, both audited (T-6 rule).
// Production only: invitations are Postgres rows, and dev auth has no Better Auth user to accept them.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { auth, emailSender } from "../auth/auth.ts";
import { ROLE_LABEL_ES_CO, Role, type RoleId } from "../auth/roles.ts";
import { env } from "../env.ts";
import { db } from "../db/client.ts";
import { isUniqueViolation } from "../db/pg-errors.ts";
import { coproperties, memberships, membershipInvitations } from "../db/schema.ts";
import { acceptInvitationBodySchema, createInvitationBodySchema } from "@gestiaph/contracts/tenant";
import { clientIp, recordAccessAudit } from "./audit.ts";
import { isDevAuthEnabled } from "./auth-dev.ts";
import { errorResponse } from "./errors.ts";
import { requireTenantContext } from "./guard.ts";
import { withTenantContext } from "./rls.ts";
import { redactForLog } from "../observability/redact.ts";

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
export async function handleCreateInvitation(req: Request): Promise<Response> {
  if (isDevAuthEnabled()) return errorResponse("devAuthUnsupported");

  const ctx = await requireTenantContext(req);
  if (ctx instanceof Response) return ctx;
  if (!ctx.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");

  const json: unknown = await req.json().catch(() => undefined);
  const parsed = createInvitationBodySchema.safeParse(json);
  if (!parsed.success) return errorResponse("validationFailed");
  const email = parsed.data.email;
  const roles = [...new Set(parsed.data.roles)] as RoleId[];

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
    if (!created) return errorResponse("copropertyNotFound");

    const invitationUrl = `${env.WEB_ORIGIN}/invitacion?token=${encodeURIComponent(token)}`;
    const roleLabels = roles.map((role) => ROLE_LABEL_ES_CO[role]).join(", ");
    const expiryLabel = expiresAt.toLocaleDateString("es-CO", {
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
    } catch (err) {
      // An undelivered invitation must not stay pending until it expires; the admin can issue a new one.
      await withTenantContext(
        { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
        async (tx) => {
          await tx.update(membershipInvitations).set({ status: "expired" }).where(eq(membershipInvitations.id, created.id));
        },
      );
      console.error("invitation e-mail delivery failed", redactForLog(err));
      return errorResponse("invitationEmailFailed");
    }

    return Response.json(
      { id: created.id, email, roles, expires_at: expiresAt.toISOString(), invitation_token: token },
      { status: 201 },
    );
  } catch (err) {
    // Partial unique index membership_invitation_pending_email_uidx: a live pending invitation exists for this e-mail.
    if (isUniqueViolation(err)) return errorResponse("invitationPending");
    throw err;
  }
}

/**
 * POST /v1/memberships/invitations/accept. Requires a Better Auth session whose e-mail is verified (D-3) and equals the
 * invitation's e-mail. The token is looked up through membership_invitation_by_token (SECURITY DEFINER, because no
 * tenant context exists yet). Accept, membership insert and audit row run in one tenant transaction: any failure
 * rolls back, leaving the invitation pending.
 */
export async function handleAcceptInvitation(req: Request): Promise<Response> {
  if (isDevAuthEnabled()) return errorResponse("devAuthUnsupported");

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
