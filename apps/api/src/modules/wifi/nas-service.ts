// NAS de Wi-Fi por copropiedad (M70 fatia 2b). Cada NAS tiene su propia API key (hash) y su propio secreto RADIUS
// (cifrado, rotable). Toda consulta corre en el contexto de la copropiedad del NAS, con la management company real.
import { and, eq, sql } from "drizzle-orm";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { coproperties, wifiNasDevice } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { apiKeyMatches, decryptRadiusSecret, encryptRadiusSecret, generateNasApiKey, generateRadiusSecret, hashNasApiKey } from "./nas-crypto.ts";

/**
 * Identidad de servicio para las llamadas de FreeRADIUS. Es explícita: no es un usuario humano. Su alcance es la
 * copropiedad de la URL y la management company real de esa copropiedad, leída en el propio contexto.
 */
export const RADIUS_SERVICE_USER_ID = "radius-service";

export class NasKeyMissingError extends Error {
  constructor() {
    super("RADIUS_NAS_SECRET_KEY is not configured");
  }
}

export class NasIdentifierTakenError extends Error {
  constructor() {
    super("nas identifier already exists in this coproperty");
  }
}

export type NasRow = typeof wifiNasDevice.$inferSelect;

/** Lee la management company de la copropiedad dentro de su propio contexto (RLS de coproperties por id). */
export async function resolveCopropertyScope(copropertyId: string): Promise<{ managementCompanyId: string } | null> {
  return withTenantContext({ userId: RADIUS_SERVICE_USER_ID, copropertyId, managementCompanyId: "" }, async (tx) => {
    const [row] = await tx
      .select({ managementCompanyId: coproperties.managementCompanyId })
      .from(coproperties)
      .where(eq(coproperties.id, copropertyId))
      .limit(1);
    return row ? { managementCompanyId: row.managementCompanyId } : null;
  });
}

/** Autentica al NAS: identificador y API key deben pertenecer a esta copropiedad y el NAS debe estar activo. */
export async function authenticateNas(input: {
  copropertyId: string;
  managementCompanyId: string;
  nasIdentifier: string;
  apiKey: string;
  pepper: Buffer;
}): Promise<NasRow | null> {
  return withTenantContext(
    { userId: RADIUS_SERVICE_USER_ID, copropertyId: input.copropertyId, managementCompanyId: input.managementCompanyId },
    async (tx) => {
      const [row] = await tx
        .select()
        .from(wifiNasDevice)
        .where(and(eq(wifiNasDevice.nasIdentifier, input.nasIdentifier), eq(wifiNasDevice.status, "active")))
        .limit(1);
      if (!row) return null;
      return apiKeyMatches(input.apiKey, row.apiKeyHash, input.pepper) ? row : null;
    },
  );
}

/** Secreto RADIUS en claro del NAS. Solo para generar la configuración del daemon; nunca en respuestas comunes. */
export function readRadiusSecret(row: NasRow, key: Buffer): string {
  return decryptRadiusSecret(row.radiusSecretEnc, key);
}

export type NasCredentials = { id: string; nasIdentifier: string; apiKey: string; radiusSecret: string };

/** Alta de NAS. Devuelve las credenciales en claro una sola vez. */
export function createNasDevice(
  ctx: TenantContext,
  input: { nasIdentifier: string; model: "mikrotik" | "unifi" },
  encryptionKey: Buffer | null,
): Promise<NasCredentials> {
  if (!encryptionKey) throw new NasKeyMissingError();
  const apiKey = generateNasApiKey();
  const radiusSecret = generateRadiusSecret();
  return withTenantContext(ctx, async (tx) => {
    try {
      const [row] = await tx
        .insert(wifiNasDevice)
        .values({
          copropertyId: ctx.copropertyId,
          nasIdentifier: input.nasIdentifier,
          model: input.model,
          apiKeyHash: hashNasApiKey(apiKey, encryptionKey),
          radiusSecretEnc: encryptRadiusSecret(radiusSecret, encryptionKey),
        })
        .returning({ id: wifiNasDevice.id });
      return { id: row!.id, nasIdentifier: input.nasIdentifier, apiKey, radiusSecret };
    } catch (err) {
      if (isUniqueViolation(err)) throw new NasIdentifierTakenError();
      throw err;
    }
  });
}

/** Rota la API key del NAS. La anterior deja de servir de inmediato. Devuelve null si el NAS no es de la copropiedad. */
export function rotateNasApiKey(
  ctx: TenantContext,
  id: string,
  encryptionKey: Buffer | null,
): Promise<{ apiKey: string } | null> {
  if (!encryptionKey) throw new NasKeyMissingError();
  const apiKey = generateNasApiKey();
  return withTenantContext(ctx, async (tx: DbTx) => {
    const [row] = await tx
      .update(wifiNasDevice)
      .set({ apiKeyHash: hashNasApiKey(apiKey, encryptionKey), apiKeyVersion: sql`${wifiNasDevice.apiKeyVersion} + 1`, rotatedAt: new Date() })
      .where(eq(wifiNasDevice.id, id))
      .returning({ id: wifiNasDevice.id });
    return row ? { apiKey } : null;
  });
}

/** Rota el secreto RADIUS del NAS. Requiere reconfigurar el equipo y el daemon en el mismo ciclo. */
export function rotateRadiusSecret(
  ctx: TenantContext,
  id: string,
  encryptionKey: Buffer | null,
): Promise<{ radiusSecret: string } | null> {
  if (!encryptionKey) throw new NasKeyMissingError();
  const radiusSecret = generateRadiusSecret();
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .update(wifiNasDevice)
      .set({ radiusSecretEnc: encryptRadiusSecret(radiusSecret, encryptionKey), radiusSecretVersion: sql`${wifiNasDevice.radiusSecretVersion} + 1`, rotatedAt: new Date() })
      .where(eq(wifiNasDevice.id, id))
      .returning({ id: wifiNasDevice.id });
    return row ? { radiusSecret } : null;
  });
}
