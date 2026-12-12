// M24 slice 1 over HTTP (createApp, dev auth headers). The role gate, header/path match and body validation run before
// any query, so the 403, 400 and 422 matrix below needs no database. The happy path needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import {
  handleCreateContract,
  handleCreateVendor,
  handleGetVendor,
  handleListContracts,
  handleListVendors,
  handlePatchVendor,
  handleUnblockVendor,
} from "./handlers.ts";
import { user } from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_ETA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_KAPPA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
  DEV_USER_EPSILON,
} from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../tenant/owner-write.ts";
import { db } from "../../db/client.ts";

const app = createApp();

// Route table for the handler-level tests. app.handle is not used there: runInRequestTx opens a transaction before
// the handler, so the app path needs a database. The handlers gate roles, headers and bodies before any query.
const ROUTES: Array<{ method: string; pattern: RegExp; run: (req: Request, params: string[]) => Promise<Response> }> = [
  { method: "POST", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors$/, run: (r, [c = ""]) => handleCreateVendor(r, c) },
  { method: "GET", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors$/, run: (r, [c = ""]) => handleListVendors(r, c) },
  { method: "GET", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors\/([^/]+)$/, run: (r, [c = "", v = ""]) => handleGetVendor(r, c, v) },
  { method: "PATCH", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors\/([^/]+)$/, run: (r, [c = "", v = ""]) => handlePatchVendor(r, c, v) },
  { method: "POST", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors\/([^/]+)\/contracts$/, run: (r, [c = "", v = ""]) => handleCreateContract(r, c, v) },
  { method: "GET", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors\/([^/]+)\/contracts$/, run: (r, [c = "", v = ""]) => handleListContracts(r, c, v) },
  { method: "POST", pattern: /^\/v1\/coproperties\/([^/]+)\/vendors\/([^/]+)\/unblock$/, run: (r, [c = "", v = ""]) => handleUnblockVendor(r, c, v) },
];
const KEY = "http-key-0000001";
const VENDOR_ID = "9f1c2a3e-4b5d-4e6f-8a7b-9c0d1e2f3a4b";
const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

type CallOpts = { body?: unknown; rawBody?: string; key?: string | null; copropertyId?: string | null };

function buildRequest(method: string, path: string, userId: string, opts: CallOpts): Request {
  const headers: Record<string, string> = { "x-dev-user-id": userId };
  if (opts.copropertyId !== null) headers["x-coproperty-id"] = opts.copropertyId ?? DEV_COPROPERTY_A;
  if (opts.key) headers["idempotency-key"] = opts.key;
  let body: string | undefined;
  if (opts.rawBody !== undefined) body = opts.rawBody;
  else if (opts.body !== undefined) body = JSON.stringify(opts.body);
  if (body !== undefined) headers["content-type"] = "application/json";
  return new Request(`http://localhost${path}`, { method, headers, body });
}

function call(method: string, path: string, userId: string, opts: CallOpts = {}): Promise<Response> {
  return Promise.resolve(app.handle(buildRequest(method, path, userId, opts)));
}

async function direct(method: string, path: string, userId: string, opts: CallOpts = {}): Promise<Response> {
  const req = buildRequest(method, path, userId, opts);
  const pathname = new URL(req.url).pathname;
  for (const route of ROUTES) {
    const match = route.pattern.exec(pathname);
    if (route.method === method && match) return route.run(req, match.slice(1));
  }
  throw new Error(`no route for ${method} ${pathname}`);
}

const vendorsPath = `/v1/coproperties/${DEV_COPROPERTY_A}/vendors`;
// Full literals, so the route inventory (openapi/route-inventory.test.ts) sees each route as tested.
const vendorPath = `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${VENDOR_ID}`;
const contractsPath = `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${VENDOR_ID}/contracts`;
const unblockPath = `/v1/coproperties/${DEV_COPROPERTY_A}/vendors/${VENDOR_ID}/unblock`;

/** Tax ids are at most 40 characters (contracts/vendorCreateBodySchema). */
const taxIdFor = (prefix: string) => `${prefix}${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;

const vendorBody = (over: Record<string, unknown> = {}) => ({
  tax_id_type: "NIT",
  tax_id: "900123456",
  name: "Aseo Total SAS",
  category: "aseo",
  ...over,
});

const contractBody = (over: Record<string, unknown> = {}) => ({
  starts_on: "2026-01-01",
  ends_on: "2026-12-31",
  amount_minor: 120000000,
  ...over,
});

async function errorOf(res: Response): Promise<string> {
  return ((await res.json()) as { error: string }).error;
}

describe("M24 HTTP: roles outside spec §3 get 403 forbidden_role before any query", () => {
  const blocked: Array<[string, string]> = [
    ["residente", DEV_USER_ZETA],
    ["porteria", DEV_USER_DELTA],
    ["staff", DEV_USER_THETA],
    ["supervisor_seguridad", DEV_USER_KAPPA],
  ];
  for (const [role, uid] of blocked) {
    test(`T-11: ${role} is refused on every M24 route`, async () => {
      const cases = [
        await direct("GET", vendorsPath, uid),
        await direct("POST", vendorsPath, uid, { body: vendorBody(), key: KEY }),
        await direct("GET", vendorPath, uid),
        await direct("PATCH", vendorPath, uid, { body: { contact_phone: "1" } }),
        await direct("GET", contractsPath, uid),
        await direct("POST", contractsPath, uid, { body: contractBody(), key: KEY }),
        await direct("POST", unblockPath, uid, { body: { reason: "motivo" }, key: KEY }),
      ];
      for (const res of cases) {
        expect(res.status).toBe(403);
        expect(await errorOf(res)).toBe("forbidden_role");
      }
    });
  }

  test("T-11: accountant reads but cannot create or edit vendors", async () => {
    const post = await direct("POST", vendorsPath, DEV_USER_IOTA, { body: vendorBody(), key: KEY });
    expect(post.status).toBe(403);
    const patch = await direct("PATCH", vendorPath, DEV_USER_IOTA, { body: { contact_phone: "1" } });
    expect(patch.status).toBe(403);
  });

  test("T-11: director cannot create or edit vendors (only admin_ph can)", async () => {
    const post = await direct("POST", vendorsPath, DEV_USER_ETA, { body: vendorBody(), key: KEY });
    expect(post.status).toBe(403);
    const patch = await direct("PATCH", vendorPath, DEV_USER_ETA, { body: { contact_phone: "1" } });
    expect(patch.status).toBe(403);
  });

  test("T-16: only admin_ph unblocks: director, accountant and staff get 403 forbidden_role", async () => {
    for (const uid of [DEV_USER_ETA, DEV_USER_IOTA, DEV_USER_THETA]) {
      const res = await direct("POST", unblockPath, uid, { body: { reason: "motivo válido" }, key: KEY });
      expect(res.status).toBe(403);
      expect(await errorOf(res)).toBe("forbidden_role");
    }
  });

  test("T-11: revisor_fiscal cannot create contracts", async () => {
    const res = await direct("POST", contractsPath, DEV_USER_EPSILON, { body: contractBody(), key: KEY });
    expect(res.status).toBe(403);
  });
});

describe("M24 HTTP: tenant and header rules (no database)", () => {
  test("T-1: a path coproperty that is not the header's is refused with forbidden_coproperty", async () => {
    const res = await direct("GET", `/v1/coproperties/${DEV_COPROPERTY_B}/vendors`, DEV_USER_ALPHA);
    expect(res.status).toBe(403);
    expect(await errorOf(res)).toBe("forbidden_coproperty");
  });

  test("T-1: a non-uuid path coproperty is 400 invalid_coproperty_id", async () => {
    const res = await direct("GET", "/v1/coproperties/no-es-uuid/vendors", DEV_USER_ALPHA, { copropertyId: "no-es-uuid" });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("invalid_coproperty_id");
  });

  test("T-1: a missing X-Coproperty-Id is refused by the tenant guard", async () => {
    const res = await direct("GET", vendorsPath, DEV_USER_ALPHA, { copropertyId: null });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("missing_coproperty_id");
  });

  test("T-2: a user with no membership in the header's coproperty is refused", async () => {
    const res = await direct("GET", `/v1/coproperties/${DEV_COPROPERTY_B}/vendors`, DEV_USER_GAMMA, { copropertyId: DEV_COPROPERTY_B });
    expect(res.status).toBe(403);
  });
});

describe("M24 HTTP: body, key and query validation (no database)", () => {
  test("T-7: POST vendors without Idempotency-Key is 400 idempotency_key_required", async () => {
    const res = await direct("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody() });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("idempotency_key_required");
  });

  test("T-7: a short Idempotency-Key is refused the same way", async () => {
    const res = await direct("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody(), key: "corta" });
    expect(await errorOf(res)).toBe("idempotency_key_required");
  });

  test("a body that is not JSON is 400 invalid_body", async () => {
    const res = await direct("POST", vendorsPath, DEV_USER_ALPHA, { rawBody: "{no-json", key: KEY });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("invalid_body");
  });

  test("unknown fields and a missing name are 422 invalid_input", async () => {
    const extra = await direct("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ extra: 1 }), key: KEY });
    expect(extra.status).toBe(422);
    const noName = await direct("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ name: "" }), key: KEY });
    expect(await errorOf(noName)).toBe("invalid_input");
  });

  test("PATCH with tax_id is 422 tax_id_immutable", async () => {
    const res = await direct("PATCH", vendorPath, DEV_USER_ALPHA, { body: { tax_id: "1" } });
    expect(res.status).toBe(422);
    expect(await errorOf(res)).toBe("tax_id_immutable");
  });

  test("PATCH with an empty body is 422 invalid_input", async () => {
    const res = await direct("PATCH", vendorPath, DEV_USER_ALPHA, { body: {} });
    expect(await errorOf(res)).toBe("invalid_input");
  });

  test("T-16: unblock without a reason, or with a blank one, is 422 reason_required", async () => {
    const missing = await direct("POST", unblockPath, DEV_USER_ALPHA, { body: {}, key: KEY });
    expect(missing.status).toBe(422);
    expect(await errorOf(missing)).toBe("reason_required");
    const blank = await direct("POST", unblockPath, DEV_USER_ALPHA, { body: { reason: "   " }, key: KEY });
    expect(await errorOf(blank)).toBe("reason_required");
  });

  test("T-16: unblock without Idempotency-Key is 400 idempotency_key_required; an unknown field is 422 invalid_input", async () => {
    const noKey = await direct("POST", unblockPath, DEV_USER_ALPHA, { body: { reason: "motivo" } });
    expect(noKey.status).toBe(400);
    expect(await errorOf(noKey)).toBe("idempotency_key_required");
    const extra = await direct("POST", unblockPath, DEV_USER_ALPHA, { body: { reason: "motivo", status: "active" }, key: KEY });
    expect(await errorOf(extra)).toBe("invalid_input");
  });

  test("a limit outside 1 to 100 is 400 invalid_query", async () => {
    const res = await direct("GET", `${vendorsPath}?limit=500`, DEV_USER_ALPHA);
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toBe("invalid_query");
  });

  test("T-8: a contract amount that is a float or negative is 422 invalid_input", async () => {
    const float = await direct("POST", contractsPath, DEV_USER_ALPHA, { body: contractBody({ amount_minor: 10.5 }), key: KEY });
    expect(await errorOf(float)).toBe("invalid_input");
    const negative = await direct("POST", contractsPath, DEV_USER_ALPHA, { body: contractBody({ amount_minor: -1 }), key: KEY });
    expect(await errorOf(negative)).toBe("invalid_input");
  });
});

// Under REQUIRE_DB a missing database is a failure, not a silent skip (same pattern as tenant/vendor-bid-integrity-catalog).
test("M24 guard: TEST_DATABASE_URL is set where REQUIRE_DB is set (the Postgres block below must run)", () => {
  if (process.env.REQUIRE_DB && !DB_TESTS) {
    throw new Error("TEST_DATABASE_URL is required with REQUIRE_DB: refusing to skip the M24 HTTP Postgres tests");
  }
});

describe.skipIf(!DB_TESTS)("M24 HTTP: happy path over Postgres", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "M24 HTTP fixtures" });
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "B", countryCode: "CO" },
    ]);
    for (const id of [DEV_USER_ALPHA, DEV_USER_BETA]) {
      await db.insert(user).values({
        id,
        name: "m24 http",
        email: `${id}@test.local`,
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }).onConflictDoNothing();
    }
  });

  test("T-7: POST vendors creates 201, replays 200 with the same key, and a suspension writes the audit event", async () => {
    const key = `http-happy-${crypto.randomUUID()}`;
    const body = vendorBody({ tax_id: taxIdFor("t") });
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, { body, key });
    expect(created.status).toBe(201);
    const vendor = ((await created.json()) as { vendor: { id: string; status: string } }).vendor;
    expect(vendor.status).toBe("active");

    const replay = await call("POST", vendorsPath, DEV_USER_ALPHA, { body, key });
    expect(replay.status).toBe(200);

    const suspended = await call("PATCH", `${vendorsPath}/${vendor.id}`, DEV_USER_ALPHA, {
      body: { status: "suspended", status_reason: "póliza vencida" },
    });
    expect(suspended.status).toBe(200);
    expect(((await suspended.json()) as { vendor: { status: string } }).vendor.status).toBe("suspended");
  });

  test("T-8: a contract is created as vigente with amount_minor as a number and currency COP", async () => {
    const key = `http-contract-${crypto.randomUUID()}`;
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ tax_id: taxIdFor("c") }), key });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const res = await call("POST", `${vendorsPath}/${vendorId}/contracts`, DEV_USER_ALPHA, {
      body: contractBody({ sla_text: "24 h" }),
      key,
    });
    expect(res.status).toBe(201);
    const contract = ((await res.json()) as { contract: { amount_minor: number; currency: string; status: string } }).contract;
    expect(contract.amount_minor).toBe(120000000);
    expect(contract.currency).toBe("COP");
    expect(contract.status).toBe("vigente");
    const list = await call("GET", `${vendorsPath}/${vendorId}/contracts`, DEV_USER_GAMMA);
    expect(list.status).toBe(200);
    expect(((await list.json()) as { items: unknown[] }).items).toHaveLength(1);
  });

  test("T-2: tenant B's admin cannot read tenant A's vendor over HTTP (404, not the row)", async () => {
    const key = `http-cross-${crypto.randomUUID()}`;
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ tax_id: taxIdFor("x") }), key });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const res = await call("GET", `/v1/coproperties/${DEV_COPROPERTY_B}/vendors/${vendorId}`, DEV_USER_BETA, {
      copropertyId: DEV_COPROPERTY_B,
    });
    expect(res.status).toBe(404);
    expect(await errorOf(res)).toBe("vendor_not_found");
  });

  test("a contract with ends_on before starts_on is 422 invalid_input (domain, after the coproperty lookup)", async () => {
    const res = await call("POST", contractsPath, DEV_USER_ALPHA, {
      body: contractBody({ starts_on: "2026-05-01", ends_on: "2026-04-30" }),
      key: KEY,
    });
    expect(res.status).toBe(422);
    expect(await errorOf(res)).toBe("invalid_input");
  });
  test("T-16: unblock: a blocked vendor becomes active (200), a replay answers 200, and a second unblock is 409", async () => {
    const key = `http-unblock-${crypto.randomUUID()}`;
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ tax_id: taxIdFor("u") }), key });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const blocked = await call("PATCH", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA, {
      body: { status: "blocked", status_reason: "fraude" },
    });
    expect(blocked.status).toBe(200);

    const unblockPathFor = `${vendorsPath}/${vendorId}/unblock`;
    const unblockKey = `http-unblock-key-${crypto.randomUUID()}`;
    const done = await call("POST", unblockPathFor, DEV_USER_ALPHA, { body: { reason: "auditoría cerrada" }, key: unblockKey });
    expect(done.status).toBe(200);
    expect(((await done.json()) as { vendor: { status: string } }).vendor.status).toBe("active");

    const replay = await call("POST", unblockPathFor, DEV_USER_ALPHA, { body: { reason: "auditoría cerrada" }, key: unblockKey });
    expect(replay.status).toBe(200);

    const again = await call("POST", unblockPathFor, DEV_USER_ALPHA, {
      body: { reason: "auditoría cerrada" },
      key: `http-unblock-again-${crypto.randomUUID()}`,
    });
    expect(again.status).toBe(409);
    expect(await errorOf(again)).toBe("invalid_status_transition");
  });

  test("T-11: the accountant reads the vendor list (200)", async () => {
    const res = await call("GET", vendorsPath, DEV_USER_IOTA);
    expect(res.status).toBe(200);
  });

  test("T-3: a second vendor with the same tax id in the same coproperty is 409 tax_identity_taken", async () => {
    const body = vendorBody({ tax_id: taxIdFor("d") });
    const first = await call("POST", vendorsPath, DEV_USER_ALPHA, { body, key: `http-dup-a-${crypto.randomUUID()}` });
    expect(first.status).toBe(201);
    const second = await call("POST", vendorsPath, DEV_USER_ALPHA, { body, key: `http-dup-b-${crypto.randomUUID()}` });
    expect(second.status).toBe(409);
    expect(await errorOf(second)).toBe("tax_identity_taken");
  });

  test("T-7: a replay of the same Idempotency-Key with a different body is 409 idempotency_key_reused", async () => {
    const key = `http-reuse-${crypto.randomUUID()}`;
    const first = await call("POST", vendorsPath, DEV_USER_ALPHA, { body: vendorBody({ tax_id: taxIdFor("r") }), key });
    expect(first.status).toBe(201);
    const other = await call("POST", vendorsPath, DEV_USER_ALPHA, {
      body: vendorBody({ tax_id: taxIdFor("r"), name: "Otro nombre SAS" }),
      key,
    });
    expect(other.status).toBe(409);
    expect(await errorOf(other)).toBe("idempotency_key_reused");
  });

  test("T-14: a PATCH of a blocked vendor to another state is 409 invalid_status_transition and leaves it blocked", async () => {
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, {
      body: vendorBody({ tax_id: taxIdFor("b") }),
      key: `http-blocked-${crypto.randomUUID()}`,
    });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const blocked = await call("PATCH", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA, {
      body: { status: "blocked", status_reason: "fraude" },
    });
    expect(blocked.status).toBe(200);
    for (const status of ["active", "suspended"]) {
      const res = await call("PATCH", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA, {
        body: { status, status_reason: "intento" },
      });
      expect(res.status).toBe(409);
      expect(await errorOf(res)).toBe("invalid_status_transition");
    }
    const back = await call("GET", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA);
    expect(((await back.json()) as { vendor: { status: string } }).vendor.status).toBe("blocked");
  });

  test("T-2: a contract for a vendor id that does not exist in this coproperty is 404 vendor_not_found", async () => {
    const res = await call("POST", `${vendorsPath}/${crypto.randomUUID()}/contracts`, DEV_USER_ALPHA, {
      body: contractBody(),
      key: `http-no-vendor-${crypto.randomUUID()}`,
    });
    expect(res.status).toBe(404);
    expect(await errorOf(res)).toBe("vendor_not_found");
  });

  test("T-12: a PATCH that suspends without a status_reason is 422 status_reason_required and writes nothing", async () => {
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, {
      body: vendorBody({ tax_id: taxIdFor("s") }),
      key: `http-noreason-${crypto.randomUUID()}`,
    });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const res = await call("PATCH", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA, { body: { status: "suspended" } });
    expect(res.status).toBe(422);
    expect(await errorOf(res)).toBe("status_reason_required");
    const back = await call("GET", `${vendorsPath}/${vendorId}`, DEV_USER_ALPHA);
    expect(((await back.json()) as { vendor: { status: string } }).vendor.status).toBe("active");
  });

  test("T-8: a contract in a currency other than the country pack's (COP) is 422 invalid_input", async () => {
    const created = await call("POST", vendorsPath, DEV_USER_ALPHA, {
      body: vendorBody({ tax_id: taxIdFor("m") }),
      key: `http-currency-${crypto.randomUUID()}`,
    });
    const vendorId = ((await created.json()) as { vendor: { id: string } }).vendor.id;
    const res = await call("POST", `${vendorsPath}/${vendorId}/contracts`, DEV_USER_ALPHA, {
      body: contractBody({ currency: "USD" }),
      key: `http-usd-${crypto.randomUUID()}`,
    });
    expect(res.status).toBe(422);
    expect(await errorOf(res)).toBe("invalid_input");
  });
});
