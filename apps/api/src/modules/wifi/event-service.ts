// Credenciales de Wi-Fi de evento (M70 sección 16). Se crean al confirmar una reserva (evento del M7), se revocan al
// cancelarla, y quien reservó puede verlas y regenerarlas (D-11). Todo en withTenantContext: RLS aísla por copropiedad.
import { and, eq } from "drizzle-orm";
import { wifiEventCredential } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { hashResidentPassword } from "./credential-password.ts";
import { computeEventWindow, eventUsername, generateEventPassword, parseMaxGuests } from "./event-policy.ts";
import { decryptRadiusSecret, encryptRadiusSecret } from "./nas-crypto.ts";
import { NasKeyMissingError, RADIUS_SERVICE_USER_ID, resolveCopropertyScope } from "./nas-service.ts";

export type ConfirmedReservation = {
  eventId: string;
  copropertyId: string;
  reservationId: string;
  bookerUserId: string | null;
  startsAt: unknown;
  endsAt: unknown;
  maxOccupancy: unknown;
  bufferBeforeMin?: unknown;
  bufferAfterMin?: unknown;
};

export type EventCredentialView = {
  id: string;
  reservationId: string;
  username: string;
  password: string;
  maxGuests: number;
  validFrom: string;
  validUntil: string;
  status: "active" | "revoked";
};

type Stored = typeof wifiEventCredential.$inferSelect;

function toView(row: Stored, key: Buffer): EventCredentialView {
  return {
    id: row.id,
    reservationId: row.reservationId,
    username: row.username,
    password: decryptRadiusSecret(row.passwordEnc, key),
    maxGuests: row.maxGuests,
    validFrom: row.validFrom.toISOString(),
    validUntil: row.validUntil.toISOString(),
    status: row.status as "active" | "revoked",
  };
}

async function serviceScope(copropertyId: string) {
  const scope = await resolveCopropertyScope(copropertyId);
  if (!scope) return null;
  return { userId: RADIUS_SERVICE_USER_ID, copropertyId, managementCompanyId: scope.managementCompanyId };
}

/**
 * Reserva confirmada: crea (o actualiza) la credencial. Idempotente por eventId y por reserva. Devuelve false si el
 * evento no trae datos válidos (se ignora para no bloquear el stream) y lanza si falta la clave de cifrado (reintento).
 */
export async function applyReservationConfirmed(input: ConfirmedReservation, key: Buffer | null): Promise<boolean> {
  const window = computeEventWindow(input.startsAt, input.endsAt, input.bufferBeforeMin, input.bufferAfterMin);
  const maxGuests = parseMaxGuests(input.maxOccupancy);
  if (!window || !maxGuests || !input.bookerUserId) return false;
  if (!key) throw new NasKeyMissingError();
  const scope = await serviceScope(input.copropertyId);
  if (!scope) return false;
  const password = generateEventPassword();
  const passwordHash = await hashResidentPassword(password);
  const passwordEnc = encryptRadiusSecret(password, key);
  return withTenantContext(scope, async (tx) => {
    const [seen] = await tx
      .select({ id: wifiEventCredential.id })
      .from(wifiEventCredential)
      .where(eq(wifiEventCredential.sourceEventId, input.eventId))
      .limit(1);
    if (seen) return true;
    const [existing] = await tx
      .select({ id: wifiEventCredential.id })
      .from(wifiEventCredential)
      .where(eq(wifiEventCredential.reservationId, input.reservationId))
      .limit(1);
    if (existing) {
      // Reserva reconfirmada o con otro evento: ajusta ventana y tope, conserva usuario y contraseña, y reactiva.
      await tx
        .update(wifiEventCredential)
        .set({
          sourceEventId: input.eventId,
          maxGuests,
          validFrom: window.validFrom,
          validUntil: window.validUntil,
          status: "active",
          revokedAt: null,
        })
        .where(eq(wifiEventCredential.id, existing.id));
      return true;
    }
    await tx.insert(wifiEventCredential).values({
      copropertyId: input.copropertyId,
      reservationId: input.reservationId,
      bookerUserId: input.bookerUserId!,
      sourceEventId: input.eventId,
      username: eventUsername(input.reservationId),
      passwordHash,
      passwordEnc,
      maxGuests,
      validFrom: window.validFrom,
      validUntil: window.validUntil,
    });
    return true;
  });
}

/** Reserva cancelada: revoca la credencial de inmediato. Idempotente. */
export async function applyReservationCancelled(input: { copropertyId: string; reservationId: string }): Promise<boolean> {
  const scope = await serviceScope(input.copropertyId);
  if (!scope) return false;
  return withTenantContext(scope, async (tx) => {
    const rows = await tx
      .update(wifiEventCredential)
      .set({ status: "revoked", revokedAt: new Date() })
      .where(and(eq(wifiEventCredential.reservationId, input.reservationId), eq(wifiEventCredential.status, "active")))
      .returning({ id: wifiEventCredential.id });
    return rows.length > 0;
  });
}

/** Credenciales activas del residente que reservó. Con la clave de cifrado se muestran las contraseñas. */
export function listBookerEventCredentials(ctx: TenantContext, key: Buffer): Promise<EventCredentialView[]> {
  return withTenantContext(ctx, async (tx: DbTx) => {
    const rows = await tx
      .select()
      .from(wifiEventCredential)
      .where(and(eq(wifiEventCredential.bookerUserId, ctx.userId), eq(wifiEventCredential.status, "active")));
    return rows.map((r) => toView(r, key));
  });
}

/** D-11: quien reservó regenera la contraseña; la anterior deja de servir de inmediato. */
export async function regenerateEventPassword(
  ctx: TenantContext,
  id: string,
  key: Buffer,
): Promise<EventCredentialView | null> {
  const password = generateEventPassword();
  const passwordHash = await hashResidentPassword(password);
  const passwordEnc = encryptRadiusSecret(password, key);
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .update(wifiEventCredential)
      .set({ passwordHash, passwordEnc, rotatedAt: new Date() })
      .where(
        and(
          eq(wifiEventCredential.id, id),
          eq(wifiEventCredential.bookerUserId, ctx.userId),
          eq(wifiEventCredential.status, "active"),
        ),
      )
      .returning();
    return row ? toView(row, key) : null;
  });
}
