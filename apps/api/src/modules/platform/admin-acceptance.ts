/**
 * M62 administrator acceptance (#301): the client administrator accepts the terms of service and the data
 * processing agreement (encargado del tratamiento, Ley 1581) with a version, IP, user agent and a payload hash.
 * The platform checklist item `admin_accepted` is only markable after a row exists here; the operator cannot
 * self-certify it anymore.
 *
 * The invitation lives at the management-company level (ADR-050 consequence): `membership_invitation` needs a
 * coproperty, and the freshly created shell has none yet. Only the SHA-256 of the token is stored.
 */
import { createHash, randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { auth, emailSender } from "../../auth/auth.ts";
import { authDb, db } from "../../db/client.ts";
import { user } from "../../db/schema.ts";
import { sqlStateOf } from "../../db/pg-errors.ts";
import { env } from "../../env.ts";
import { clientIp } from "../../tenant/audit.ts";
import { isDevAuthEnabled, resolveUserIdFromRequest } from "../../tenant/auth-dev.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { enterUserContext } from "../../tenant/rls.ts";

/** Invitation validity, same 7-day window as a tenant membership invitation. */
export const ADMIN_INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Versions of the legal documents the administrator can accept today. A new text is a new version: both values
 * are stored with the acceptance, and an old version is refused instead of being silently accepted.
 */
export const ADMIN_ACCEPTANCE_VERSIONS = {
  terms: "2026-12-14",
  dpa: "2026-12-14",
} as const;

const TOKEN_MIN = 20;
const TOKEN_MAX = 200;

export function hashAdminInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type AcceptancePayload = {
  tokenHash: string;
  userId: string;
  email: string;
  termsVersion: string;
  dpaVersion: string;
  ip: string;
  userAgent: string;
};

/**
 * Hash of the acceptance evidence. It binds the invitation, the identity, the versions and the request context;
 * `accepted_at` is not included because the database stamps it. Stored as `payload_hash`.
 */
export function acceptancePayloadHash(payload: AcceptancePayload): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        payload.tokenHash,
        payload.userId,
        payload.email,
        payload.termsVersion,
        payload.dpaVersion,
        payload.ip,
        payload.userAgent,
      ]),
    )
    .digest("hex");
}

export function newAdminInvitationToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashAdminInvitationToken(token) };
}

/** Sends the invitation e-mail through the configured sender (outbox in development and test). */
export async function sendAdminInvitationEmail(input: {
  to: string;
  token: string;
  expiresAt: Date;
}): Promise<void> {
  const invitationUrl = `${env.WEB_ORIGIN}/invitacion-admin?token=${encodeURIComponent(input.token)}`;
  const expiryLabel = input.expiresAt.toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota",
  });
  await emailSender.sendInvitationEmail({
    to: input.to,
    subject: "Invitación de administrador GestiaPH",
    text: `Hola,\n\nRecibió una invitación para administrar su copropiedad en GestiaPH.\n\nPara aceptarla, abra este enlace e inicie sesión con este mismo correo:\n${invitationUrl}\n\nAl aceptar, confirma los términos de servicio y el acuerdo de tratamiento de datos (versión ${ADMIN_ACCEPTANCE_VERSIONS.terms} / ${ADMIN_ACCEPTANCE_VERSIONS.dpa}). La invitación vence el ${expiryLabel}.\n\nSi no esperaba este mensaje, puede ignorarlo.`,
    invitationUrl,
  });
}

type Caller = { userId: string; email: string };

/**
 * Caller of the acceptance route. Production takes the Better Auth session; dev auth reads the same user row on
 * the auth connection. An unverified e-mail is refused: accepting a legal agreement requires a verified identity.
 */
async function resolveAcceptanceCaller(request: Request): Promise<Caller | Response> {
  if (!isDevAuthEnabled()) {
    const session = await auth.api.getSession({ headers: request.headers, query: { disableCookieCache: true } });
    if (!session?.user) return errorResponse("unauthenticated");
    if (session.user.emailVerified !== true) return errorResponse("emailNotVerified");
    return { userId: session.user.id, email: session.user.email.trim().toLowerCase() };
  }
  const resolved = resolveUserIdFromRequest(request);
  if (resolved instanceof Response) return resolved;
  const [row] = await authDb
    .select({ email: user.email, emailVerified: user.emailVerified })
    .from(user)
    .where(eq(user.id, resolved))
    .limit(1);
  if (!row) return errorResponse("forbiddenRole");
  if (row.emailVerified !== true) return errorResponse("emailNotVerified");
  return { userId: resolved, email: row.email.trim().toLowerCase() };
}

/**
 * POST /v1/onboarding/admin-invitation/accept  { token, terms_version, dpa_version }
 * Any authenticated user with a verified e-mail may call it; the invitation token and its e-mail decide whose it
 * is. The definer function records the acceptance atomically with marking the invitation accepted.
 */
export async function handleAcceptAdminInvitation(request: Request): Promise<Response> {
  const caller = await resolveAcceptanceCaller(request);
  if (caller instanceof Response) return caller;

  let body: { token?: unknown; terms_version?: unknown; dpa_version?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return Response.json({ error: "invalid_payload", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (token.length < TOKEN_MIN || token.length > TOKEN_MAX) {
    return Response.json({ error: "invalid_token", message: "La invitación no es válida." }, { status: 400 });
  }
  const termsVersion = typeof body.terms_version === "string" ? body.terms_version : "";
  const dpaVersion = typeof body.dpa_version === "string" ? body.dpa_version : "";
  if (termsVersion !== ADMIN_ACCEPTANCE_VERSIONS.terms || dpaVersion !== ADMIN_ACCEPTANCE_VERSIONS.dpa) {
    return Response.json(
      {
        error: "unsupported_acceptance_version",
        message: "La versión de los términos o del acuerdo de datos ya no es la vigente.",
        current: ADMIN_ACCEPTANCE_VERSIONS,
      },
      { status: 400 },
    );
  }

  const tokenHash = hashAdminInvitationToken(token);
  const ip = clientIp(request) ?? "unknown";
  const userAgent = (request.headers.get("user-agent") ?? "").trim().slice(0, 300) || "unknown";
  const payloadHash = acceptancePayloadHash({
    tokenHash,
    userId: caller.userId,
    email: caller.email,
    termsVersion,
    dpaVersion,
    ip,
    userAgent,
  });

  try {
    const accountId = await db.transaction(async (tx) => {
      // ADR-036: the tenant middleware is the only setter of app.user_id, never a handler.
      await enterUserContext(tx, caller.userId);
      const rows = (await tx.execute(sql`
        select platform_accept_admin_invitation(
          ${tokenHash}, ${caller.userId}, ${caller.email}, ${termsVersion}, ${dpaVersion}, ${ip}, ${userAgent}, ${payloadHash}
        ) as account_id
      `)) as unknown as { account_id: string }[];
      return rows[0]?.account_id;
    });
    if (!accountId) return errorResponse("adminInvitationNotFound");
    return Response.json(
      {
        accepted: true,
        account_id: accountId,
        terms_version: termsVersion,
        dpa_version: dpaVersion,
      },
      { status: 201 },
    );
  } catch (error) {
    const state = sqlStateOf(error);
    if (state === "P0002") return errorResponse("adminInvitationNotFound");
    if (state === "22023") {
      return Response.json({ error: "invalid_acceptance", message: "Los datos del acepto no son válidos." }, { status: 400 });
    }
    if (state === "42501") return errorResponse("forbiddenRole");
    throw error;
  }
}
