// Cadastro de plantão por copropiedad (M52-14). Cada función corre en withTenantContext: RLS limita las filas a la
// copropiedad del contexto, y cada alteración escribe su fila de auditoría en la misma transacción.
import { and, asc, eq } from "drizzle-orm";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { oncallContact, oncallContactAudit } from "../../db/schema.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { OncallInput } from "./validate.ts";

export class OncallOrderTakenError extends Error {
  constructor() {
    super("oncall escalation order already taken");
  }
}

export type OncallContactRow = {
  id: string;
  copropertyId: string;
  fullName: string;
  phone: string;
  schedule: string;
  escalationOrder: number;
  updatedAt: string;
};

type Stored = typeof oncallContact.$inferSelect;

function toRow(r: Stored): OncallContactRow {
  return {
    id: r.id,
    copropertyId: r.copropertyId,
    fullName: r.fullName,
    phone: r.phone,
    schedule: r.schedule,
    escalationOrder: r.escalationOrder,
    updatedAt: r.updatedAt.toISOString(),
  };
}

async function audit(
  tx: DbTx,
  ctx: TenantContext,
  contactId: string,
  action: "create" | "update" | "delete",
  before: OncallContactRow | null,
  after: OncallContactRow | null,
): Promise<void> {
  await tx.insert(oncallContactAudit).values({
    copropertyId: ctx.copropertyId,
    contactId,
    action,
    actorUserId: ctx.userId,
    before,
    after,
  });
}

export function listOncallContacts(ctx: TenantContext): Promise<OncallContactRow[]> {
  return withTenantContext(ctx, async (tx) => {
    const rows = await tx
      .select()
      .from(oncallContact)
      .where(eq(oncallContact.copropertyId, ctx.copropertyId))
      .orderBy(asc(oncallContact.escalationOrder));
    return rows.map(toRow);
  });
}

export function createOncallContact(ctx: TenantContext, input: OncallInput): Promise<OncallContactRow> {
  return withTenantContext(ctx, async (tx) => {
    try {
      const [row] = await tx
        .insert(oncallContact)
        .values({
          copropertyId: ctx.copropertyId,
          fullName: input.fullName,
          phone: input.phone,
          schedule: input.schedule,
          escalationOrder: input.escalationOrder,
        })
        .returning();
      if (!row) throw new Error("oncall insert returned no row");
      const out = toRow(row);
      await audit(tx, ctx, out.id, "create", null, out);
      return out;
    } catch (err) {
      if (isUniqueViolation(err)) throw new OncallOrderTakenError();
      throw err;
    }
  });
}

/** Returns null when the contact is not visible in this coproperty (missing or another tenant's). */
export function updateOncallContact(
  ctx: TenantContext,
  id: string,
  patch: Partial<OncallInput>,
): Promise<OncallContactRow | null> {
  return withTenantContext(ctx, async (tx) => {
    const [current] = await tx
      .select()
      .from(oncallContact)
      .where(and(eq(oncallContact.id, id), eq(oncallContact.copropertyId, ctx.copropertyId)));
    if (!current) return null;
    try {
      const [row] = await tx
        .update(oncallContact)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(oncallContact.id, id), eq(oncallContact.copropertyId, ctx.copropertyId)))
        .returning();
      if (!row) throw new Error("oncall update returned no row");
      const before = toRow(current);
      const after = toRow(row);
      await audit(tx, ctx, id, "update", before, after);
      return after;
    } catch (err) {
      if (isUniqueViolation(err)) throw new OncallOrderTakenError();
      throw err;
    }
  });
}

export function deleteOncallContact(ctx: TenantContext, id: string): Promise<boolean> {
  return withTenantContext(ctx, async (tx) => {
    const [current] = await tx
      .select()
      .from(oncallContact)
      .where(and(eq(oncallContact.id, id), eq(oncallContact.copropertyId, ctx.copropertyId)));
    if (!current) return false;
    await tx
      .delete(oncallContact)
      .where(and(eq(oncallContact.id, id), eq(oncallContact.copropertyId, ctx.copropertyId)));
    await audit(tx, ctx, id, "delete", toRow(current), null);
    return true;
  });
}
