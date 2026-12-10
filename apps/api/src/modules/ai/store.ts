// M19 AI store: every statement runs through withTenantContext (FORCE RLS per coproperty_id), inside the caller's
// transaction. The ledger holds ids, token counts and hashes only; no prompt or reply text is written here (RN-11).
import { and, count, eq, gte, sql } from "drizzle-orm";
import { aiBudget, aiRun } from "../../db/schema.ts";
import type { DbTx } from "../../tenant/rls.ts";

/** Reads the tenant's daily token limit and locks its budget row FOR UPDATE. Null when the row is missing or the limit is NULL. */
export async function lockDailyTokenLimit(tx: DbTx, copropertyId: string): Promise<number | null> {
  const [row] = await tx
    .select({ limit: aiBudget.dailyTokenLimit })
    .from(aiBudget)
    .where(eq(aiBudget.copropertyId, copropertyId))
    .for("update");
  return row ? row.limit : null;
}

export async function tokensUsedSince(tx: DbTx, copropertyId: string, since: Date): Promise<number> {
  const [row] = await tx
    .select({ total: sql<number>`coalesce(sum(${aiRun.promptTokens} + ${aiRun.completionTokens}), 0)` })
    .from(aiRun)
    .where(and(eq(aiRun.copropertyId, copropertyId), gte(aiRun.createdAt, since)));
  return Number(row?.total ?? 0);
}

export async function runsSince(tx: DbTx, copropertyId: string, since: Date): Promise<number> {
  const [row] = await tx
    .select({ n: count() })
    .from(aiRun)
    .where(and(eq(aiRun.copropertyId, copropertyId), gte(aiRun.createdAt, since)));
  return Number(row?.n ?? 0);
}

export async function dailyTokenLimitOf(tx: DbTx, copropertyId: string): Promise<number | null> {
  const [row] = await tx.select({ limit: aiBudget.dailyTokenLimit }).from(aiBudget).where(eq(aiBudget.copropertyId, copropertyId));
  return row ? row.limit : null;
}

export type NewRun = {
  copropertyId: string;
  actorUserId: string;
  purpose: string;
  modelId: string;
  status: "completed" | "failed";
  promptTokens: number;
  completionTokens: number;
  inputHash: string;
};

export async function insertRun(tx: DbTx, values: NewRun): Promise<string> {
  const [row] = await tx.insert(aiRun).values(values).returning({ id: aiRun.id });
  if (!row) throw new Error("insert returned no row");
  return row.id;
}
