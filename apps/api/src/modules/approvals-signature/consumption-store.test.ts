// M36 single-use consumption in Postgres: one consumption per approval, same-transaction rollback, subject and status
// checks, tenant isolation (RLS and the composite FK), and a real race between two consumers. Needs TEST_DATABASE_URL.
import { beforeEach, describe, expect, test } from "bun:test";
import { sql } from "drizzle-orm";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID, DEV_USER_GAMMA } from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { type ConsumeApprovalInput } from "./consumption.ts";
import { approvalConsumptionStore } from "./consumption-store.ts";
import { DomainError } from "./domain.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
if (!DB_TESTS && (process.env.CI || process.env.REQUIRE_DB)) {
  throw new Error("consumption-store.test: TEST_DATABASE_URL is required in CI (CI or REQUIRE_DB is set)");
}

const ctx = (copropertyId: string): TenantContext => ({
  userId: DEV_USER_GAMMA,
  managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
  copropertyId,
  roles: ["presidente_consejo", "consejero"],
});

async function seedApproval(
  copropertyId: string,
  opts: { status?: string; subjectType?: string; subjectId?: string } = {},
): Promise<string> {
  const id = `cons-${crypto.randomUUID()}`;
  await ownerTx(copropertyId, (tx) =>
    tx.execute(sql`
      insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref, subject_type, subject_id)
      values (${id}, ${copropertyId}::uuid, 'Consumo', 'double', 2, ${opts.status ?? "approved"}, 'M36',
              ${opts.subjectType ?? "document_asset"}, ${opts.subjectId ?? "doc-42"})`),
  );
  return id;
}

function input(copropertyId: string, approvalId: string, over: Partial<ConsumeApprovalInput> = {}): ConsumeApprovalInput {
  return {
    approvalId,
    copropertyId,
    subjectType: "document_asset",
    subjectId: "doc-42",
    ...over,
  };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    const cause = (e as { cause?: unknown } | null)?.cause;
    if (cause instanceof DomainError) return cause.code;
    throw e;
  }
  return "no_error";
}

function consume(copropertyId: string, i: ConsumeApprovalInput) {
  return withTenantContext(ctx(copropertyId), (tx) => approvalConsumptionStore.consumeApproval(tx, i));
}

describe.skipIf(!DB_TESTS)("M36 single-use consumption in Postgres", () => {
  beforeEach(() => {
    // Each test seeds its own approval (text ids are unique per run), so no reset is needed.
  });

  test("an approved approval is consumed once, and returns consumedAt", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    const done = await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    expect(done.approvalId).toBe(id);
    expect(done.consumedAt).toBeInstanceOf(Date);
  });

  test("a second consumer of the same approval gets approval_already_consumed", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    expect(await codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id)))).toBe("approval_already_consumed");
  });

  test("the consumption is in the caller's transaction: a rollback of the act undoes it", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    await expect(
      withTenantContext(ctx(DEV_COPROPERTY_A), async (tx) => {
        await approvalConsumptionStore.consumeApproval(tx, input(DEV_COPROPERTY_A, id));
        throw new Error("act failed after consume");
      }),
    ).rejects.toThrow("act failed after consume");
    // The rolled-back transaction left no consumption, so the approval is still consumable.
    const done = await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    expect(done.approvalId).toBe(id);
  });

  test("a pending approval is refused with approval_not_approved", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A, { status: "pending" });
    expect(await codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id)))).toBe("approval_not_approved");
  });

  test("an approval bound to another act is refused with approval_subject_mismatch", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A, { subjectId: "doc-42" });
    expect(await codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id, { subjectId: "doc-99" })))).toBe(
      "approval_subject_mismatch",
    );
  });

  test("an approval with no subject never matches an act", async () => {
    const id = `cons-${crypto.randomUUID()}`;
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref)
        values (${id}, ${DEV_COPROPERTY_A}::uuid, 'Sem sujeito', 'double', 2, 'approved', 'M36')`),
    );
    expect(await codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id)))).toBe("approval_subject_mismatch");
  });

  test("an act with an empty subject is refused as invalid_subject, even for an approval with no subject", async () => {
    const id = `cons-${crypto.randomUUID()}`;
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.execute(sql`
        insert into approval (id, coproperty_id, title, quorum, votes_required, status, module_ref)
        values (${id}, ${DEV_COPROPERTY_A}::uuid, 'Sem sujeito vazio', 'double', 2, 'approved', 'M36')`),
    );
    expect(
      await codeOf(consume(DEV_COPROPERTY_A, { ...input(DEV_COPROPERTY_A, id), subjectId: "" })),
    ).toBe("invalid_subject");
  });

  test("consumption is append-only for the application role: no UPDATE and no DELETE", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    // drizzle wraps the driver error ("Failed query: ..."), so the Postgres message is on the cause.
    const deniedMessage = async (run: () => Promise<unknown>): Promise<string> => {
      try {
        await run();
      } catch (error) {
        const cause = (error as { cause?: { message?: string } }).cause;
        return `${(error as Error).message} ${cause?.message ?? ""}`;
      }
      return "no error";
    };
    const updated = await deniedMessage(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`update approval_consumption set consumed_by = 'x' where approval_id = ${id}`),
      ),
    );
    expect(updated).toMatch(/permission denied/);
    const deleted = await deniedMessage(() =>
      withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
        tx.execute(sql`delete from approval_consumption where approval_id = ${id}`),
      ),
    );
    expect(deleted).toMatch(/permission denied/);
  });

  test("the consumer recorded is the session user, not a value the caller passes", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    const rows = await withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
      tx.execute<{ consumed_by: string }>(sql`select consumed_by from approval_consumption where approval_id = ${id}`),
    );
    expect(rows[0]?.consumed_by).toBe(DEV_USER_GAMMA);
  });

  test("consuming without a session user is refused with consumer_required", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    const code = await codeOf(
      ownerTx(DEV_COPROPERTY_A, (tx) => approvalConsumptionStore.consumeApproval(tx, input(DEV_COPROPERTY_A, id))),
    );
    expect(code).toBe("consumer_required");
  });

  test("another copropiedad cannot consume the approval (approval_not_found) and cannot read its consumption", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    expect(await codeOf(consume(DEV_COPROPERTY_B, input(DEV_COPROPERTY_B, id)))).toBe("approval_not_found");
    await consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id));
    const seenByB = await withTenantContext(ctx(DEV_COPROPERTY_B), (tx) =>
      tx.execute(sql`select approval_id from approval_consumption where approval_id = ${id}`),
    );
    expect(seenByB).toHaveLength(0);
  });

  test("a race between two consumers: exactly one wins, the other gets approval_already_consumed", async () => {
    const id = await seedApproval(DEV_COPROPERTY_A);
    const results = await Promise.all([
      codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id))),
      codeOf(consume(DEV_COPROPERTY_A, input(DEV_COPROPERTY_A, id))),
    ]);
    expect(results.filter((r) => r === "no_error")).toHaveLength(1);
    expect(results.filter((r) => r === "approval_already_consumed")).toHaveLength(1);
    const rows = await withTenantContext(ctx(DEV_COPROPERTY_A), (tx) =>
      tx.execute(sql`select count(*)::int as n from approval_consumption where approval_id = ${id}`),
    );
    expect(Number((rows[0] as { n: number }).n)).toBe(1);
  });
});
