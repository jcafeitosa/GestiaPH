// Autorización de residente para FreeRADIUS vía rlm_rest (M70 fatia 2). El daemon reenvía usuario y senha en claro
// solo dentro de la red interna; aquí la senha se verifica contra el hash bcrypt y nunca se registra.
// El tenant lo fija la URL (generada desde la configuración del NAS), no el cuerpo de la petición.
import { and, eq, gte, lte } from "drizzle-orm";
import { wifiCredential, wifiEventCredential } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { verifyResidentPassword } from "./credential-password.ts";

import { RADIUS_SERVICE_USER_ID } from "./nas-service.ts";
import { env } from "../../env.ts";
import { DEFAULT_TIME_ZONE, GUEST_USERNAME, verifyGuestPassword } from "./guest-password.ts";

const PASSWORD_MAX = 128;
let dummyHash: Promise<string> | null = null;
// Hash de referencia para usuarios inexistentes: iguala el coste de verificación y evita enumeración por tiempo.
function getDummyHash(): Promise<string> {
  dummyHash ??= Bun.password.hash("not-a-real-password-0000", { algorithm: "bcrypt", cost: 12 });
  return dummyHash;
}

export async function authorizeResidentLogin(input: {
  copropertyId: string;
  managementCompanyId: string;
  username: string;
  password: string;
}): Promise<boolean> {
  if (input.password.length === 0 || input.password.length > PASSWORD_MAX) return false;
  const username = input.username.trim().toLowerCase();
  const row = await withTenantContext(
    { userId: RADIUS_SERVICE_USER_ID, copropertyId: input.copropertyId, managementCompanyId: input.managementCompanyId },
    async (tx) => {
      const [found] = await tx
        .select({ passwordHash: wifiCredential.passwordHash })
        .from(wifiCredential)
        .where(and(eq(wifiCredential.username, username), eq(wifiCredential.status, "active")))
        .limit(1);
      return found ?? null;
    },
  );
  if (!row) {
    await verifyResidentPassword(input.password, await getDummyHash());
    return false;
  }
  return verifyResidentPassword(input.password, row.passwordHash);
}

export type WifiAuthDecision = { accept: boolean; /** Tope de sesiones simultáneas (solo Wi-Fi de evento). */ simultaneousUse?: number };

/**
 * Decisión completa para FreeRADIUS: credencial de residente o credencial de evento vigente (ventana de la reserva con
 * buffers). La de evento acepta como máximo `max_guests` sesiones simultáneas (la ocupación máxima del espacio).
 */
export async function authorizeWifiLogin(input: {
  copropertyId: string;
  managementCompanyId: string;
  username: string;
  password: string;
  now?: Date;
}): Promise<WifiAuthDecision> {
  if (input.password.length === 0 || input.password.length > PASSWORD_MAX) return { accept: false };
  const username = input.username.trim().toLowerCase();
  const now = input.now ?? new Date();
  // RF-180: the daily guest login `gest` has a RADIUS path. The derived password (current key or the
  // configured previous key, yesterday only inside the midnight grace) is verified without touching
  // the database; a miss falls through to resident/event credentials, so legacy rows literally named
  // `gest` (created before the username was reserved) keep working until they expire.
  if (username === GUEST_USERNAME) {
    const wifi = env.WIFI;
    const guestOk = verifyGuestPassword({
      masterKey: wifi.WIFI_GUEST_MASTER_KEY ?? "",
      keyVersion: wifi.WIFI_GUEST_MASTER_KEY_VERSION,
      previousMasterKey: wifi.WIFI_GUEST_MASTER_KEY_PREVIOUS,
      previousKeyVersion: wifi.WIFI_GUEST_MASTER_KEY_PREVIOUS_VERSION,
      copropertyId: input.copropertyId,
      now,
      timeZone: DEFAULT_TIME_ZONE,
      password: input.password,
    });
    if (guestOk) return { accept: true };
  }
  const found = await withTenantContext(
    { userId: RADIUS_SERVICE_USER_ID, copropertyId: input.copropertyId, managementCompanyId: input.managementCompanyId },
    async (tx) => {
      const [resident] = await tx
        .select({ passwordHash: wifiCredential.passwordHash })
        .from(wifiCredential)
        .where(and(eq(wifiCredential.username, username), eq(wifiCredential.status, "active")))
        .limit(1);
      if (resident) return { hash: resident.passwordHash, maxGuests: undefined as number | undefined };
      const [event] = await tx
        .select({ passwordHash: wifiEventCredential.passwordHash, maxGuests: wifiEventCredential.maxGuests })
        .from(wifiEventCredential)
        .where(
          and(
            eq(wifiEventCredential.username, username),
            eq(wifiEventCredential.status, "active"),
            lte(wifiEventCredential.validFrom, now),
            gte(wifiEventCredential.validUntil, now),
          ),
        )
        .limit(1);
      return event ? { hash: event.passwordHash, maxGuests: event.maxGuests as number | undefined } : null;
    },
  );
  if (!found) {
    await verifyResidentPassword(input.password, await getDummyHash());
    return { accept: false };
  }
  const ok = await verifyResidentPassword(input.password, found.hash);
  return ok ? { accept: true, simultaneousUse: found.maxGuests } : { accept: false };
}
