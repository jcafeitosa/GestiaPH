// Autorización de residente para FreeRADIUS vía rlm_rest (M70 fatia 2). El daemon reenvía usuario y senha en claro
// solo dentro de la red interna; aquí la senha se verifica contra el hash bcrypt y nunca se registra.
// El tenant lo fija la URL (generada desde la configuración del NAS), no el cuerpo de la petición.
import { and, eq } from "drizzle-orm";
import { wifiCredential } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { verifyResidentPassword } from "./credential-password.ts";

/**
 * Identidad de sistema para la consulta de RADIUS: sin usuario humano ni management company. Las políticas de
 * wifi_credential solo filtran por coproperty_id, así que el contexto basta. No se usa para escribir.
 */
export const RADIUS_SYSTEM_USER = "radius-system";

const PASSWORD_MAX = 128;
let dummyHash: Promise<string> | null = null;
// Hash de referencia para usuarios inexistentes: iguala el coste de verificación y evita enumeración por tiempo.
function getDummyHash(): Promise<string> {
  dummyHash ??= Bun.password.hash("not-a-real-password-0000", { algorithm: "bcrypt", cost: 12 });
  return dummyHash;
}

export async function authorizeResidentLogin(input: {
  copropertyId: string;
  username: string;
  password: string;
}): Promise<boolean> {
  if (input.password.length === 0 || input.password.length > PASSWORD_MAX) return false;
  const username = input.username.trim().toLowerCase();
  const row = await withTenantContext(
    { userId: RADIUS_SYSTEM_USER, copropertyId: input.copropertyId, managementCompanyId: "" },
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
