// Credenciais de hotspot do residente (M70 fatia 1). Cada função corre em withTenantContext: RLS limita as linhas à
// copropiedad do contexto, e o filtro por userId limita ao próprio residente.
import { and, count, eq } from "drizzle-orm";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { wifiCredential } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { hashResidentPassword } from "./credential-password.ts";
import { WIFI_MAX_CREDENTIALS_PER_RESIDENT, type CredentialInput } from "./validate.ts";

export class WifiUsernameTakenError extends Error {
  constructor() {
    super("wifi username already exists in this coproperty");
  }
}

export class WifiCredentialLimitError extends Error {
  constructor() {
    super("resident reached the active wifi credential limit");
  }
}

export type WifiCredentialRow = {
  id: string;
  username: string;
  status: "active" | "revoked";
  createdAt: string;
  rotatedAt: string | null;
  revokedAt: string | null;
};

type Stored = typeof wifiCredential.$inferSelect;

// Nunca inclui password_hash: a resposta da API não expõe nem o hash.
function toRow(r: Stored): WifiCredentialRow {
  return {
    id: r.id,
    username: r.username,
    status: r.status as "active" | "revoked",
    createdAt: r.createdAt.toISOString(),
    rotatedAt: r.rotatedAt?.toISOString() ?? null,
    revokedAt: r.revokedAt?.toISOString() ?? null,
  };
}

export function listResidentCredentials(ctx: TenantContext): Promise<WifiCredentialRow[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(wifiCredential)
      .where(and(eq(wifiCredential.userId, ctx.userId), eq(wifiCredential.status, "active")));
    return rows.map(toRow);
  });
}

export function createResidentCredential(ctx: TenantContext, input: CredentialInput): Promise<WifiCredentialRow> {
  return withTenantContext(ctx, async (tx) => {
    const [active] = await tx
      .select({ n: count() })
      .from(wifiCredential)
      .where(and(eq(wifiCredential.userId, ctx.userId), eq(wifiCredential.status, "active")));
    if (Number(active?.n ?? 0) >= WIFI_MAX_CREDENTIALS_PER_RESIDENT) throw new WifiCredentialLimitError();
    const passwordHash = await hashResidentPassword(input.password);
    try {
      const [row] = await tx
        .insert(wifiCredential)
        .values({
          copropertyId: ctx.copropertyId,
          userId: ctx.userId,
          username: input.username,
          passwordHash,
        })
        .returning();
      return toRow(row!);
    } catch (err) {
      if (isUniqueViolation(err)) throw new WifiUsernameTakenError();
      throw err;
    }
  });
}

/** Troca a senha. Devolve null se a credencial não é do residente ou não está ativa. */
export function changeResidentPassword(
  ctx: TenantContext,
  id: string,
  password: string,
): Promise<WifiCredentialRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const passwordHash = await hashResidentPassword(password);
    const [row] = await tx
      .update(wifiCredential)
      .set({ passwordHash, rotatedAt: new Date() })
      .where(and(eq(wifiCredential.id, id), eq(wifiCredential.userId, ctx.userId), eq(wifiCredential.status, "active")))
      .returning();
    return row ? toRow(row) : null;
  });
}

/** Revoga (soft delete). Mantém a linha para auditoria. Devolve null se não encontrada. */
export function revokeResidentCredential(ctx: TenantContext, id: string): Promise<WifiCredentialRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .update(wifiCredential)
      .set({ status: "revoked", revokedAt: new Date() })
      .where(and(eq(wifiCredential.id, id), eq(wifiCredential.userId, ctx.userId), eq(wifiCredential.status, "active")))
      .returning();
    return row ? toRow(row) : null;
  });
}
