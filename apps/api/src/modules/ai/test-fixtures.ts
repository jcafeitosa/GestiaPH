import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
// Fixtures for the M42 database suites (http.test.ts, service-db.test.ts). Test-only: no production code imports this.
// Mandates and users are seeded through the RLS role (withTenantContext) or the owner for reference rows, as the other
// tenant suites do. The agent token key is the dev key: the suites set AI_AGENT_TOKEN_ALLOW_DEV_KEY=1 (env.ts).
import { createHash, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { agentMandates, aiRuns, user } from "../../db/schema.ts";
import { Role } from "../../auth/roles.ts";
import { withTenantContext, type TenantScope } from "../../tenant/rls.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ETA,
  DEV_USER_ZETA,
  resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import { mintAgentToken, AGENT_TOKEN_HEADER } from "./agent-token.ts";
import { db } from "../../db/client.ts";
import type { TenantContext } from "../../tenant/types.ts";

process.env.AI_AGENT_TOKEN_ALLOW_DEV_KEY = "1";

export { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ETA, DEV_USER_ZETA };

/** Tools of the default mandate: a read, a draft, a write and a human-only tool (legal.sign, RN-7). */
export const MANDATE_TOOLS = ["ledger.read", "pqrs.draft_reply", "ledger.write_note", "legal.sign"] as const;
export const DRAFT_TOOL = "pqrs.draft_reply";
export const WRITE_TOOL = "ledger.write_note";
export const READ_TOOL = "ledger.read";
export const MODULE = "pqrs";

export const sha = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");
export const hashA = sha("input-a");
export const hashB = sha("output-b");

export function scopeFor(copropertyId: string, userId: string = DEV_USER_ALPHA): TenantScope {
  return { userId, copropertyId, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
}

export function tenantCtx(copropertyId: string, userId: string = DEV_USER_ALPHA, roles: TenantContext["roles"] = [Role.ADMIN_PH]): TenantContext {
  return { ...scopeFor(copropertyId, userId), roles };
}

/** Reference rows the FKs need: the management company, both coproperties, and the users the suites act as. */
export async function ensureTenantRows(): Promise<void> {
  await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
  await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
  const now = new Date();
  for (const id of [DEV_USER_ALPHA, DEV_USER_BETA, DEV_USER_ETA, DEV_USER_ZETA]) {
    await db
      .insert(user)
      .values({ id, name: `Prueba M42 ${id.slice(-4)}`, email: `${id}@test.local`, createdAt: now, updatedAt: now })
      .onConflictDoNothing();
  }
  resetDevTenantStore();
}

/** Seeds an active mandate for `agentId` in the coproperty (RLS insert as that coproperty's admin). */
export async function seedMandate(
  copropertyId: string,
  agentId: string = randomUUID(),
  overrides: Partial<{ modules: string[]; tools: string[]; status: "active" | "suspended" | "revoked" }> = {},
) {
  const [mandate] = await withTenantContext(scopeFor(copropertyId), (tx) =>
    tx
      .insert(agentMandates)
      .values({
        copropertyId,
        agentId,
        modules: overrides.modules ?? [MODULE, "cartera"],
        tools: overrides.tools ?? [...MANDATE_TOOLS],
        valueLimitMinor: 5_000_000,
        approvedTextRef: "acta-2026-12-10#m42",
        status: "active", // the trigger starts every mandate active; a non-active seed moves there below
      })
      .returning(),
  );
  if (overrides.status && overrides.status !== "active") {
    // Transitions are guarded (active -> suspended | revoked); the seed takes the legal path.
    await withTenantContext(scopeFor(copropertyId), (tx) =>
      tx.update(agentMandates).set({ status: overrides.status! }).where(eq(agentMandates.id, mandate!.id)),
    );
    return { ...mandate!, status: overrides.status };
  }
  return mandate!;
}

/** Agent identity for a seeded mandate. */
export function principalOf(mandate: { id: string; agentId: string; copropertyId: string }) {
  return {
    agent_id: mandate.agentId,
    mandate_id: mandate.id,
    coproperty_id: mandate.copropertyId,
    management_company_id: DEV_MANAGEMENT_COMPANY_ID,
  };
}

export function agentHeaders(mandate: { id: string; agentId: string; copropertyId: string }): Record<string, string> {
  return {
    [AGENT_TOKEN_HEADER]: mintAgentToken(principalOf(mandate)),
    "content-type": "application/json",
  };
}

/** Session headers of a human (dev auth: x-dev-user-id). */
export function humanHeaders(userId: string, copropertyId: string): Record<string, string> {
  return { "x-dev-user-id": userId, "x-coproperty-id": copropertyId, "content-type": "application/json" };
}

export function uniqueKey(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

export const agentOf = (mandate: { agentId: string }) => mandate.agentId;

export function newIdempotencyKey(): string {
  return uniqueKey("idem");
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function mandateRow(id: string, copropertyId: string) {
  const [row] = await withTenantContext(scopeFor(copropertyId), (tx) =>
    tx.select().from(agentMandates).where(eq(agentMandates.id, id)).limit(1),
  );
  return row;
}

/** A module code no other test uses, so a kill switch on it never touches another test's runs. */
export function uniqueModule(): string {
  const letters = "abcdefghijklmnopqrstuvwxyz";
  let code = "m";
  for (let i = 0; i < 12; i += 1) code += letters[Math.floor(Math.random() * letters.length)];
  return code;
}

/**
 * Cancels the runs left active in the two dev coproperties by earlier executions of a suite (the database is not reset
 * between local runs). The parallel-run quota counts them, so a suite starts from zero active runs.
 */
export async function cancelLeftoverActiveRuns(): Promise<void> {
  for (const copropertyId of [DEV_COPROPERTY_A, DEV_COPROPERTY_B]) {
    await ownerTx(copropertyId, (tx) =>
      tx
        .update(aiRuns)
        .set({ status: "cancelled", endedAt: new Date() })
        .where(inArray(aiRuns.status, ["queued", "running", "awaiting_approval", "paused"])),
    );
  }
}
