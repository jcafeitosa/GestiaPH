// #681 (ONB-1 #524): error-mapping behavior of the tenant_created step. The pure SQLSTATE map is pinned in
// onboarding.test.ts; here it is exercised through runTenantCreated with a fake transaction: mapped raises
// (42501 role gate, P0002, 22023) become failed-step outcomes, while an RLS 42501 with another message and
// any unmapped SQLSTATE rethrow the original error (500 at the HTTP layer).
import { describe, expect, test } from "bun:test";
import type { DbTx } from "../../tenant/rls.ts";
import { runTenantCreated } from "./onboarding.ts";

const ACCOUNT_ID = "00000000-0000-4000-8000-000000000001";
const pgError = (state: string, message: string) => Object.assign(new Error(message), { errno: state });
const wrapped = (state: string, message: string) => Object.assign(new Error("Failed query"), { cause: pgError(state, message) });

function fakeTx(spError: unknown): DbTx {
  let calls = 0;
  const savepoint = { execute: async () => { throw spError; } };
  const tx = {
    execute: async () => (++calls === 1 ? [{ kind: "management_company", ref_id: null }] : [{ company_name: "Acme SA" }]),
    transaction: async (cb: (sp: typeof savepoint) => unknown) => cb(savepoint),
  };
  return tx as unknown as DbTx;
}

async function caught(run: () => unknown) {
  try {
    await run();
    return null;
  } catch (e) {
    return e;
  }
}
describe("runTenantCreated error mapping (#681)", () => {
  test("42501 with the role-gate message becomes a platform_role_required failed step", async () => {
    const err = pgError("42501", "platform_operator role required");
    await expect(runTenantCreated(fakeTx(err), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "platform_role_required" });
    await expect(runTenantCreated(fakeTx(wrapped("42501", "platform_operator role required")), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "platform_role_required" });
  });

  test("P0002 becomes an account_not_found failed step, direct or drizzle-wrapped", async () => {
    await expect(runTenantCreated(fakeTx(pgError("P0002", "account not found")), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "account_not_found" });
    await expect(runTenantCreated(fakeTx(wrapped("P0002", "account not found")), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "account_not_found" });
  });

  test("22023 becomes a legal_name_invalid failed step", async () => {
    const err = pgError("22023", "legal name holds control or bidi characters");
    await expect(runTenantCreated(fakeTx(err), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "legal_name_invalid" });
  });

  test("GP001 becomes an account_kind_unsupported failed step", async () => {
    const err = pgError("GP001", "account is not a management_company");
    await expect(runTenantCreated(fakeTx(err), ACCOUNT_ID)).resolves.toEqual({ ok: false, code: "account_kind_unsupported" });
  });

  test("42501 from an RLS denial rethrows the original error (not platform_role_required)", async () => {
    const err = pgError("42501", "new row violates row-level security policy");
    expect(await caught(() => runTenantCreated(fakeTx(err), ACCOUNT_ID))).toBe(err);
    const deny = wrapped("42501", "permission denied for table management_companies");
    expect(await caught(() => runTenantCreated(fakeTx(deny), ACCOUNT_ID))).toBe(deny);
  });

  test("an unmapped SQLSTATE rethrows the original error, direct or drizzle-wrapped", async () => {
    const err = pgError("23505", "duplicate key value violates unique constraint");
    expect(await caught(() => runTenantCreated(fakeTx(err), ACCOUNT_ID))).toBe(err);
    const cancelled = pgError("57014", "canceling statement due to user request");
    expect(await caught(() => runTenantCreated(fakeTx(cancelled), ACCOUNT_ID))).toBe(cancelled);
    const wrappedUnmapped = wrapped("23505", "duplicate key value violates unique constraint");
    expect(await caught(() => runTenantCreated(fakeTx(wrappedUnmapped), ACCOUNT_ID))).toBe(wrappedUnmapped);
  });

  test("a plain error without SQLSTATE rethrows", async () => {
    const err = new Error("connection refused");
    expect(await caught(() => runTenantCreated(fakeTx(err), ACCOUNT_ID))).toBe(err);
  });
});
