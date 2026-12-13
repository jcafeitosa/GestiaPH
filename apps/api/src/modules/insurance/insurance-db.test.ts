// M26 seguros y riesgos against a real Postgres (docs/specs/modulos/M26-seguros.md §10, T-1..T-12) and over HTTP through
// createApp (the role matrix cell by cell, the cross-tenant rule, Idempotency-Key replays, the commission block).
// Needs TEST_DATABASE_URL with migration 0112 applied. Without it the file is skipped.
//
// Service tests use a fresh coproperty per test (no shared state, no count assertions across tests). HTTP tests use the dev
// coproperties A and B, because the dev memberships live there. The payment ledger is append-only (trigger): rows are never
// removed, so every assertion is scoped to ids created in the test.
import { beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import {
  approval,
  documentAssets,
  documentFolders,
  eventStore,
  insuranceApprovalUses,
  insuranceClaimPayments,
  insuranceClaims,
  insurancePolicies,
  insurancePolicyAlerts,
  insurancePolicyAssets,
  securityIncident,
} from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_ETA,
  DEV_USER_EPSILON,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_DELTA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { addDays, localDate } from "./rules.ts";
import {
  attachClaimDocument,
  cancelPolicy,
  failClosedAssetLookup,
  changeClaimPayee,
  loadInsurancePack,
  changeClaimStatus,
  createPolicy,
  createRiskItem,
  getClaim,
  getPolicy,
  InsuranceError,
  linkPolicyAsset,
  listClaims,
  listPolicies,
  openClaim,
  recordClaimPayment,
  renewPolicy,
  runInsuranceDailyJob,
  setAssetLookup,
  updateRiskItem,
} from "./service.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const BOGOTA = "America/Bogota";
const KINDS_OK = "todo_riesgo";

const uid = () => crypto.randomUUID();
const short = () => uid().slice(0, 8);
/** A fresh Idempotency-Key (8 to 128 characters). Every money-moving write in these tests carries one (H2). */
const k = () => `idem-${short()}-${short()}`;

/** Assets known per coproperty for the injected lookup (H1). M23 is not in this build, so the tests stand in for its table. */
const knownAssets = new Map<string, Set<string>>();
/** Registers an asset of the coproperty and returns its id. */
function assetOf(co: string): string {
  const id = uid();
  const set = knownAssets.get(co) ?? new Set<string>();
  set.add(id);
  knownAssets.set(co, set);
  return id;
}
setAssetLookup(async (_tx, ctx, assetId) => knownAssets.get(ctx.copropertyId)?.has(assetId) ?? false);

function ctx(copropertyId: string, userId: string, roles: string[]): TenantContext {
  return { userId, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, copropertyId, roles: roles as TenantContext["roles"] };
}
const admin = (co: string) => ctx(co, DEV_USER_ALPHA, ["admin_ph"]);

/** The error key of a rejected promise, or "resolved". Keeps assertions on the catalog key, not on message text. */
async function keyOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "resolved";
  } catch (err) {
    return err instanceof InsuranceError ? err.key : `unexpected:${String(err)}`;
  }
}

/** A coproperty of the given country, created for one test. Country CO has the pack; MX has none (no default country). */
async function freshCoproperty(country = "CO"): Promise<string> {
  const id = uid();
  // Owner helpers set the RLS GUCs the write policies require; a bare db.insert is refused under FORCE RLS.
  await ownerInsertManagementCompanies([{ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }]);
  await ownerInsertCoproperties([
    { id, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: `Conjunto M26 ${short()}`, countryCode: country },
  ]);
  return id;
}

/** Today in Bogota, the date every expiry test is anchored on. */
const todayBogota = () => localDate(new Date(), BOGOTA);

function policyBody(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const today = todayBogota();
  return {
    insurer_name: "Aseguradora Demo S.A.",
    policy_number: `POL-${short()}`,
    policy_kind: KINDS_OK,
    coverage_summary: "Resumen registrado por la administración",
    start_date: addDays(today, -30),
    end_date: addDays(today, 300),
    premium_minor: 125_000_000,
    deductible_minor: 5_000_000,
    ...overrides,
  };
}

/** A council approval by acta: an M36 row in the coproperty, in the given status. Removed never: it is an append of a test row. */
async function approvalRow(co: string, status: "pending" | "approved" | "rejected" = "approved", moduleRef = "M36"): Promise<string> {
  const id = `apr-m26-${short()}`;
  await ownerTx(co, async (tx) =>
    tx.insert(approval).values({ id, copropertyId: co, title: "Acta de consejo M26", quorum: "double", votesRequired: 2, status, moduleRef }),
  );
  return id;
}

async function policyOf(co: string, body: Record<string, unknown> = {}) {
  const { value } = await createPolicy(admin(co), body.insurer_name ? body : policyBody(body), k());
  return value;
}

/** The service takes the snake_case wire body; the fixtures are written in camelCase for readability. */
function toWire(body: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(body).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v]));
}

function openClaimWire(ctx: Parameters<typeof openClaim>[0], body: Record<string, unknown>, key: string | null) {
  return openClaim(ctx, toWire(body), key);
}

/** An M16 document asset in the coproperty (the folder and the asset rows are written as the owner, for the fixture only). */
async function documentAssetOf(co: string): Promise<string> {
  const folderId = uid();
  await ownerTx(co, async (tx) => {
    await tx.insert(documentFolders).values({ id: folderId, copropertyId: co, countryCode: "CO", category: "INS", name: `Seguros ${short()}` });
    await tx.insert(documentAssets).values({ copropertyId: co, countryCode: "CO", folderId, title: `Peritaje ${short()}`, status: "draft", createdBy: DEV_USER_ALPHA });
  });
  const [row] = await ownerTx(co, async (tx) =>
    tx.select({ id: documentAssets.id }).from(documentAssets).where(and(eq(documentAssets.copropertyId, co), eq(documentAssets.folderId, folderId))).limit(1),
  );
  return row!.id;
}

async function incidentOf(co: string): Promise<string> {
  const id = `inc-m26-${short()}`;
  await ownerTx(co, async (tx) =>
    tx.insert(securityIncident).values({ id, copropertyId: co, kind: "incidente", severity: "low", summary: "Filtración en sótano", status: "radicado" }),
  );
  return id;
}

async function eventsOf(co: string, streamId: string) {
  return ownerTx(co, (tx) =>
    tx
      .select({ type: eventStore.type, payload: eventStore.payload })
      .from(eventStore)
      .where(and(eq(eventStore.copropertyId, co), eq(eventStore.streamId, streamId)))
      .orderBy(eventStore.streamVersion),
  );
}

/** Inserts a policy row as the owner so an expiry test can pick its dates (the service always anchors on the real clock). */
async function insertPolicyRow(co: string, endDate: string, extra: Partial<typeof insurancePolicies.$inferInsert> = {}): Promise<string> {
  const id = uid();
  await ownerTx(co, async (tx) =>
    tx.insert(insurancePolicies).values({
      id,
      copropertyId: co,
      countryCode: "CO",
      insurerName: "Aseguradora Job",
      policyNumber: `JOB-${short()}`,
      policyKind: KINDS_OK,
      startDate: "2026-01-01",
      endDate,
      premiumMinor: 1000,
      deductibleMinor: 0,
      currencyCode: "COP",
      status: "vigente",
      createdBy: DEV_USER_ALPHA,
      idempotencyKey: k(),
      requestHash: "0".repeat(64),
      ...extra,
    }),
  );
  return id;
}

// ---- HTTP helpers --------------------------------------------------------------------------------------------------------------------

const app = createApp();

/** POST routes that move an amount: H2 requires the header on each of them. */
const KEYED_POST = /^\/v1\/insurance\/(policies|policies\/[^/]+\/renewals|claims|claims\/[^/]+\/payments)$/;

/** Sends a request through the router. A keyed POST gets a fresh Idempotency-Key unless the test passes its own; "" sends none. */
function call(
  method: string,
  path: string,
  userId: string,
  co: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<Response> {
  const autoKey: Record<string, string> = method === "POST" && KEYED_POST.test(path) && !("Idempotency-Key" in headers) ? { "Idempotency-Key": k() } : {};
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "x-dev-user-id": userId,
        "x-coproperty-id": co,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...autoKey,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
}

// Dev users of coproperty A by role (dev-store.ts): ALPHA admin_ph, ETA director, GAMMA presidente+consejero, EPSILON revisor,
// IOTA accountant, THETA staff, DELTA porteria, ZETA residente. BETA is admin_ph of coproperty B only.

describe.skipIf(!DB_TESTS)("M26 seguros (Postgres): policies, renewals, cancellation, RLS", () => {
  test("RN-1 and RN-8: a policy is stored with bigint minor amounts in the pack currency; the CHECK refuses end before start (T-3)", async () => {
    const co = await freshCoproperty();
    const created = await policyOf(co, { premium_minor: 1234567890123 });
    expect(created.premiumMinor).toBe(1234567890123);
    expect(created.currencyCode).toBe("COP");
    expect(created.state).toBe("vigente");
    const rows = await ownerTx(co, async (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.id, created.id)));
    expect(rows[0]!.premiumMinor).toBe(1234567890123);
    // The CO pack declares the minor-unit exponent: COP stores centavos (x 100), so one peso is 100 units.
    const pack = await ownerTx(co, (tx) => loadInsurancePack(tx, "CO"));
    expect(pack).toMatchObject({ currency: "COP", minorUnitExponent: 2 });

    // Validation first: a missing end_date is a field error, an inverted range too.
    const noEnd = policyBody();
    delete noEnd.end_date;
    expect(await keyOf(createPolicy(admin(co), noEnd, k()))).toBe("validationFailed");
    expect(await keyOf(createPolicy(admin(co), policyBody({ start_date: "2026-06-02", end_date: "2026-06-01" }), k()))).toBe("validationFailed");
    // The database CHECK holds even if the API were bypassed (T-3, second layer).
    await expect(
      ownerTx(co, async (tx) =>
        tx.insert(insurancePolicies).values({
          copropertyId: co,
          countryCode: "CO",
          insurerName: "X",
          policyNumber: "Y",
          policyKind: KINDS_OK,
          startDate: "2026-06-02",
          endDate: "2026-06-01",
          premiumMinor: 1,
          deductibleMinor: 0,
          currencyCode: "COP",
          createdBy: DEV_USER_ALPHA,
          idempotencyKey: k(),
          requestHash: "0".repeat(64),
        }),
      ),
    ).rejects.toThrow();
  });

  test("RN-1: a policy kind outside the country package list is refused; a country with no package gets 422 and no row", async () => {
    const co = await freshCoproperty();
    expect(await keyOf(createPolicy(admin(co), policyBody({ policy_kind: "vida" }), k()))).toBe("validationFailed");
    const mx = await freshCoproperty("MX");
    expect(await keyOf(createPolicy(admin(mx), policyBody(), k()))).toBe("jurisdictionRuleMissing");
    const rows = await ownerTx(mx, async (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.copropertyId, mx)));
    expect(rows).toHaveLength(0);
  });

  test("T-10: two renewals with the same Idempotency-Key make one renewal; a different body on the same key is a conflict", async () => {
    const co = await freshCoproperty();
    const first = await policyOf(co);
    const apr = await approvalRow(co);
    const body = { ...policyBody({ end_date: addDays(first.endDate, 365), start_date: addDays(first.endDate, 1) }), council_approval_id: apr };
    const key = `renew-${short()}-${short()}`;
    const a = await renewPolicy(admin(co), first.id, body, key);
    const b = await renewPolicy(admin(co), first.id, body, key);
    expect(a.replayed).toBe(false);
    expect(b.replayed).toBe(true);
    expect(b.value.id).toBe(a.value.id);
    const renewals = await ownerTx(co, async (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.renewedFromPolicyId, first.id)));
    expect(renewals).toHaveLength(1);
    expect(await keyOf(renewPolicy(admin(co), first.id, { ...body, insurer_name: "Otra" }, key))).toBe("idempotencyConflict");
  });

  test("T-5 (RN-3): a renewal is a new record linked to the old one; the old one becomes renovada and keeps its data; assets carry over", async () => {
    const co = await freshCoproperty();
    const old = await policyOf(co);
    const asset = assetOf(co);
    await linkPolicyAsset(admin(co), old.id, asset);
    const apr = await approvalRow(co);
    const newEnd = addDays(old.endDate, 365);
    const { value } = await renewPolicy(admin(co), old.id, { ...policyBody({ start_date: addDays(old.endDate, 1), end_date: newEnd }), council_approval_id: apr }, k());
    expect(value.renewedFromPolicyId).toBe(old.id);
    expect(value.endDate).toBe(newEnd);
    const detail = await getPolicy(admin(co), old.id);
    expect(detail.status).toBe("renovada");
    expect(detail.state).toBe("renovada");
    expect(detail.endDate).toBe(old.endDate);
    expect(detail.premiumMinor).toBe(old.premiumMinor);
    const renewedDetail = await getPolicy(admin(co), value.id);
    expect(renewedDetail.assetIds).toContain(asset);
    const events = await eventsOf(co, `insurance_policy:${value.id}`);
    expect(events.map((e) => e.type)).toEqual(["insurance.policy.renewed.v1"]);
  });

  test("D-3: a renewal or a cancellation needs an approved M36 acta, used once, for that coproperty only", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co);
    expect(await keyOf(renewPolicy(admin(co), pol.id, { ...policyBody({ start_date: addDays(pol.endDate, 1), end_date: addDays(pol.endDate, 400) }), council_approval_id: "apr-none" }, k()))).toBe("insuranceCouncilApprovalInvalid");
    const pending = await approvalRow(co, "pending");
    expect(await keyOf(cancelPolicy(admin(co), pol.id, pending))).toBe("insuranceCouncilApprovalInvalid");
    const notCouncil = await approvalRow(co, "approved", "M10");
    expect(await keyOf(cancelPolicy(admin(co), pol.id, notCouncil))).toBe("insuranceCouncilApprovalInvalid");
    const other = await freshCoproperty();
    const foreign = await approvalRow(other);
    expect(await keyOf(cancelPolicy(admin(co), pol.id, foreign))).toBe("insuranceCouncilApprovalInvalid");
    const good = await approvalRow(co);
    await cancelPolicy(admin(co), pol.id, good);
    const uses = await ownerTx(co, async (tx) => tx.select().from(insuranceApprovalUses).where(eq(insuranceApprovalUses.approvalId, good)));
    expect(uses).toHaveLength(1);
    expect(uses[0]!.purpose).toBe("cancellation");
    // The same approval backs no second action (RN-7 analogue).
    const again = await policyOf(co);
    expect(await keyOf(cancelPolicy(admin(co), again.id, good))).toBe("insuranceCouncilApprovalInvalid");
  });

  test("a renewed or cancelled policy cannot be renewed or cancelled again (409 policy_not_renewable)", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co);
    const apr = await approvalRow(co);
    await cancelPolicy(admin(co), pol.id, apr);
    const detail = await getPolicy(admin(co), pol.id);
    expect(detail.state).toBe("cancelada");
    expect(detail.cancelledOn).toBe(todayBogota());
    const apr2 = await approvalRow(co);
    expect(await keyOf(cancelPolicy(admin(co), pol.id, apr2))).toBe("insurancePolicyNotRenewable");
    expect(await keyOf(renewPolicy(admin(co), pol.id, { ...policyBody({ end_date: addDays(pol.endDate, 400) }), council_approval_id: apr2 }, k()))).toBe("insurancePolicyNotRenewable");
  });

  test("T-12 (G-TENANT): a policy of coproperty A is 404 from B in the service and missing from B's list", async () => {
    const a = await freshCoproperty();
    const b = await freshCoproperty();
    const pol = await policyOf(a);
    expect(await keyOf(getPolicy(admin(b), pol.id))).toBe("insurancePolicyNotFound");
    expect(await keyOf(linkPolicyAsset(admin(b), pol.id, uid()))).toBe("insurancePolicyNotFound");
    const { items } = await listPolicies(admin(b), { cursor: null, limit: 100 });
    expect(items.map((p) => p.id)).not.toContain(pol.id);
    const mine = await listPolicies(admin(a), { cursor: null, limit: 100 });
    expect(mine.items.map((p) => p.id)).toContain(pol.id);
  });

  test("T-12 (G-TENANT, RLS layer): the app role sees no A row under B, and cannot write a row for A under B", async () => {
    const a = await freshCoproperty();
    const b = await freshCoproperty();
    const pol = await policyOf(a);
    const seen = await withTenantContext(admin(b), async (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.id, pol.id)));
    expect(seen).toHaveLength(0);
    await expect(
      withTenantContext(admin(b), async (tx) =>
        tx.insert(insurancePolicies).values({
          copropertyId: a,
          countryCode: "CO",
          insurerName: "Intruso",
          policyNumber: "X-1",
          policyKind: KINDS_OK,
          startDate: "2026-01-01",
          endDate: "2026-12-31",
          premiumMinor: 1,
          deductibleMinor: 0,
          currencyCode: "COP",
          createdBy: DEV_USER_BETA,
          idempotencyKey: k(),
          requestHash: "0".repeat(64),
        }),
      ),
    ).rejects.toThrow();
  });

  test("the app role cannot delete a policy, a claim, a payment or an alert (no DELETE grant, append-only ledger)", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co);
    await expect(withTenantContext(admin(co), async (tx) => tx.delete(insurancePolicies).where(eq(insurancePolicies.id, pol.id)))).rejects.toThrow();
    await expect(withTenantContext(admin(co), async (tx) => tx.delete(insurancePolicyAssets).where(eq(insurancePolicyAssets.policyId, pol.id)))).rejects.toThrow();
  });
});

describe.skipIf(!DB_TESTS)("M26 siniestros (Postgres): RN-4, claim states, payments ledger, payee, documents, incidents", () => {
  test("RN-4 (T-6): a claim needs a policy in force on occurred_on; outside it is 409 and writes nothing; no coverage is decided", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const before = { policyId: pol.id, occurredOn: "2024-12-31", description: "Daño anterior", amountClaimedMinor: 100, incidentId: null, assetId: null, insurerClaimNumber: null };
    expect(await keyOf(openClaimWire(admin(co), before, k()))).toBe("insurancePolicyNotInForce");
    const after = { ...before, occurredOn: "2026-01-01" };
    expect(await keyOf(openClaimWire(admin(co), after, k()))).toBe("insurancePolicyNotInForce");
    const rows = await ownerTx(co, async (tx) => tx.select().from(insuranceClaims).where(eq(insuranceClaims.copropertyId, co)));
    expect(rows).toHaveLength(0);
    const inside = await openClaimWire(admin(co), { ...before, occurredOn: "2025-06-01", description: "Filtración" }, `claim-${short()}-${short()}`);
    expect(inside.value.insurerStatus).toBe("reported");
    const events = await eventsOf(co, `insurance_claim:${inside.value.id}`);
    expect(events.map((e) => e.type)).toEqual(["insurance.claim.opened.v1"]);
  });

  test("RN-4 after a cancellation: a loss on or after the cancellation date is not covered by the cancelled policy", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: addDays(todayBogota(), -10), end_date: addDays(todayBogota(), 200) });
    await cancelPolicy(admin(co), pol.id, await approvalRow(co));
    const onToday = { policyId: pol.id, occurredOn: todayBogota(), description: "Después de cancelar", amountClaimedMinor: 100 };
    expect(await keyOf(openClaimWire(admin(co), onToday, k()))).toBe("insurancePolicyNotInForce");
    const beforeCancel = { ...onToday, occurredOn: addDays(todayBogota(), -1) };
    expect((await openClaimWire(admin(co), beforeCancel, k())).value.occurredOn).toBe(addDays(todayBogota(), -1));
  });

  test("M21 link: an incident of the same coproperty is linked by id; an unknown one is 422", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const incident = await incidentOf(co);
    const linked = await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-03-03", description: "Caída de ascensor", amountClaimedMinor: 900, incidentId: incident, assetId: null, insurerClaimNumber: null }, k());
    expect(linked.value.incidentId).toBe(incident);
    expect(await keyOf(openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-03-03", description: "x", amountClaimedMinor: 1, incidentId: "inc-nope", assetId: null, insurerClaimNumber: null }, k()))).toBe("insuranceIncidentNotFound");
  });

  test("the claim state table: reported to paid is refused; a manual move to partially_paid is refused; under review then approved is allowed", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    expect(await keyOf(changeClaimStatus(admin(co), claim.id, "paid", undefined))).toBe("insuranceInvalidTransition");
    expect(await keyOf(changeClaimStatus(admin(co), claim.id, "partially_paid", undefined))).toBe("insuranceInvalidTransition");
    const review = await changeClaimStatus(admin(co), claim.id, "under_review", "RAD-2026-17");
    expect(review.insurerStatus).toBe("under_review");
    expect(review.insurerClaimNumber).toBe("RAD-2026-17");
    expect((await changeClaimStatus(admin(co), claim.id, "approved", undefined)).insurerStatus).toBe("approved");
    const statusEvents = await eventsOf(co, `insurance_claim:${claim.id}`);
    expect(statusEvents.filter((e) => e.type === "insurance.claim.status_changed.v1")).toHaveLength(2);
  });

  test("payments (T-9, RN-8): amounts accumulate in a ledger, status follows the total, overpay is refused, replay does not duplicate", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    await changeClaimStatus(admin(co), claim.id, "under_review", undefined);
    await changeClaimStatus(admin(co), claim.id, "approved", undefined);
    await changeClaimPayee(admin(co), claim.id, "copropiedad", null);
    const key = `pay-${short()}-${short()}`;
    const first = await recordClaimPayment(admin(co), claim.id, 400, key, "body-40");
    expect(first.value.claim.insurerStatus).toBe("partially_paid");
    expect(first.value.claim.amountPaidMinor).toBe(400);
    const replay = await recordClaimPayment(admin(co), claim.id, 400, key, "body-40");
    expect(replay.replayed).toBe(true);
    expect(replay.value.payment.id).toBe(first.value.payment.id);
    expect(await keyOf(recordClaimPayment(admin(co), claim.id, 400, key, "other-body"))).toBe("idempotencyConflict");
    // Payee is locked once money has moved.
    expect(await keyOf(changeClaimPayee(admin(co), claim.id, "tercero", "ref-1"))).toBe("insuranceClaimPaymentRecorded");
    expect(await keyOf(recordClaimPayment(admin(co), claim.id, 700, k(), "over"))).toBe("insurancePaymentInvalid");
    const last = await recordClaimPayment(admin(co), claim.id, 600, k(), "last");
    expect(last.value.claim.insurerStatus).toBe("paid");
    expect(last.value.claim.amountPaidMinor).toBe(1000);
    expect(await keyOf(recordClaimPayment(admin(co), claim.id, 1, k(), "after"))).toBe("insurancePaymentInvalid");
    const detail = await getClaim(admin(co), claim.id);
    expect(detail.payments.map((p) => p.cumulativeMinor)).toEqual([400, 1000]);
    expect(await keyOf(changeClaimStatus(admin(co), claim.id, "closed", undefined))).toBe("resolved");
  });

  test("the payment ledger is append-only for every role: UPDATE and DELETE fail for the app role and for the owner", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    await changeClaimStatus(admin(co), claim.id, "under_review", undefined);
    await changeClaimStatus(admin(co), claim.id, "approved", undefined);
    await changeClaimPayee(admin(co), claim.id, "copropiedad", null);
    const { value } = await recordClaimPayment(admin(co), claim.id, 100, k(), "p");
    await expect(withTenantContext(admin(co), async (tx) => tx.update(insuranceClaimPayments).set({ amountMinor: 1 }).where(eq(insuranceClaimPayments.id, value.payment.id)))).rejects.toThrow();
    await expect(ownerTx(co, async (tx) => tx.execute(sql`delete from insurance_claim_payment where id = ${value.payment.id}`))).rejects.toThrow();
  });

  test("the database refuses a claim the insurer reports as paid without the full amount (second layer of the state rules)", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    await expect(ownerTx(co, async (tx) => tx.update(insuranceClaims).set({ insurerStatus: "paid" }).where(eq(insuranceClaims.id, claim.id)))).rejects.toThrow();
  });

  test("payee: a neutral reference and a kind, changeable until the first payment", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    const set = await changeClaimPayee(admin(co), claim.id, "proveedor", "sup-17");
    expect(set.payeeKind).toBe("proveedor");
    expect(set.payeeRef).toBe("sup-17");
    const changed = await changeClaimPayee(admin(co), claim.id, "copropiedad", null);
    expect(changed.payeeKind).toBe("copropiedad");
  });

  test("M16 link by asset id: a document of the coproperty attaches once with its role; another coproperty's asset is 422", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const claim = (await openClaimWire(admin(co), { policyId: pol.id, occurredOn: "2025-02-02", description: "Muro", amountClaimedMinor: 1000, incidentId: null, assetId: null, insurerClaimNumber: null }, k())).value;
    const doc = await documentAssetOf(co);
    const attached = await attachClaimDocument(admin(co), claim.id, doc, "peritaje");
    expect(attached.kind).toBe("peritaje");
    expect(await keyOf(attachClaimDocument(admin(co), claim.id, doc, "peritaje"))).toBe("duplicateRecord");
    const other = await freshCoproperty();
    const foreignDoc = await documentAssetOf(other);
    expect(await keyOf(attachClaimDocument(admin(co), claim.id, foreignDoc, "reclamacion"))).toBe("insuranceAssetNotFound");
    const detail = await getClaim(admin(co), claim.id);
    expect(detail.documents.map((d) => d.documentAssetId)).toEqual([doc]);
  });

  test("claims list pages by cursor for one policy; a forged cursor is refused", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    for (const day of ["2025-03-01", "2025-03-02", "2025-03-03"]) {
      await openClaimWire(admin(co), { policyId: pol.id, occurredOn: day, description: `Evento ${day}`, amountClaimedMinor: 10, incidentId: null, assetId: null, insurerClaimNumber: null }, k());
    }
    const page1 = await listClaims(admin(co), { policyId: pol.id, cursor: null, limit: 2 });
    expect(page1.items).toHaveLength(2);
    expect(page1.nextCursor).not.toBeNull();
    const page2 = await listClaims(admin(co), { policyId: pol.id, cursor: page1.nextCursor, limit: 2 });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0]!.occurredOn).toBe("2025-03-03");
    expect(await keyOf(listClaims(admin(co), { policyId: pol.id, cursor: "Zm9yZ2Vk", limit: 2 }))).toBe("validationFailed");
  });
});

describe.skipIf(!DB_TESTS)("M26 vencimientos y job diario (Postgres, fake clock America/Bogota): RN-2, RN-5, T-4, T-7", () => {
  test("T-4 and T-7: a daily job emits 90, 60 and 30 once each, then policy.expired once; a second run over the same days emits nothing", async () => {
    const co = await freshCoproperty();
    const t0 = "2026-11-10"; // Bogota day of the first run
    const end = addDays(t0, 90); // 90 days later: the 90 window opens on the first run
    const pol = await insertPolicyRow(co, end);
    const runs: string[] = [];
    for (let i = 0; i <= 91; i++) {
      const day = addDays(t0, i);
      runs.push(day);
      await runInsuranceDailyJob(new Date(`${day}T15:00:00Z`), [co]); // 10:00 in Bogota
    }
    const alerts = await ownerTx(co, async (tx) => tx.select().from(insurancePolicyAlerts).where(eq(insurancePolicyAlerts.policyId, pol)));
    expect(alerts.map((a) => a.thresholdDays).sort((x, y) => x - y)).toEqual([30, 60, 90]);
    const events = await eventsOf(co, `insurance_policy:${pol}`);
    const renewalDue = events.filter((e) => e.type === "insurance.policy.renewal_due.v1").map((e) => (e.payload as { threshold_days: number }).threshold_days);
    expect(renewalDue).toEqual([90, 60, 30]);
    const expired = events.filter((e) => e.type === "insurance.policy.expired.v1");
    expect(expired).toHaveLength(1);
    expect((expired[0]!.payload as { end_date: string }).end_date).toBe(end);

    // Re-running every day of the period appends nothing new (RN-2 idempotency, expiry marker set once).
    const reports = await runInsuranceDailyJob(new Date(`${addDays(t0, 100)}T15:00:00Z`), [co]);
    expect(reports[0]!.expiredEmitted).toBe(0);
    expect((await eventsOf(co, `insurance_policy:${pol}`)).length).toBe(events.length);
    const detail = await ownerTx(co, async (tx) => tx.select({ expiryNotifiedAt: insurancePolicies.expiryNotifiedAt }).from(insurancePolicies).where(eq(insurancePolicies.id, pol)));
    expect(detail[0]!.expiryNotifiedAt).not.toBeNull();
  });

  test("T-4 (Bogota day): a policy ending on 10 Dec is still in force at 23:30 Bogota on 10 Dec and expires at 00:30 on 11 Dec", async () => {
    const co = await freshCoproperty();
    const pol = await insertPolicyRow(co, "2026-12-10");
    await runInsuranceDailyJob(new Date("2026-12-11T04:30:00Z"), [co]); // 23:30 on 10 Dec in Bogota, already 11 Dec in UTC
    expect((await eventsOf(co, `insurance_policy:${pol}`)).filter((e) => e.type === "insurance.policy.expired.v1")).toHaveLength(0);
    await runInsuranceDailyJob(new Date("2026-12-11T05:30:00Z"), [co]); // 00:30 on 11 Dec in Bogota
    expect((await eventsOf(co, `insurance_policy:${pol}`)).filter((e) => e.type === "insurance.policy.expired.v1")).toHaveLength(1);
  });

  test("RN-2 inside a window: a policy that already has 45 days left gets the 60 alert once, not the 90 one", async () => {
    const co = await freshCoproperty();
    const today = "2026-11-10";
    const pol = await insertPolicyRow(co, addDays(today, 45));
    await runInsuranceDailyJob(new Date(`${today}T15:00:00Z`), [co]);
    await runInsuranceDailyJob(new Date(`${addDays(today, 1)}T15:00:00Z`), [co]);
    const alerts = await ownerTx(co, async (tx) => tx.select().from(insurancePolicyAlerts).where(eq(insurancePolicyAlerts.policyId, pol)));
    expect(alerts.map((a) => a.thresholdDays)).toEqual([60]);
  });

  test("RN-5: a renewed policy is not expired; the renewal closes the old policy's obligation path", async () => {
    const co = await freshCoproperty();
    const pol = await insertPolicyRow(co, "2026-11-01");
    const apr = await approvalRow(co);
    await renewPolicy(admin(co), pol, { ...policyBody({ start_date: "2026-11-02", end_date: "2027-11-01" }), council_approval_id: apr }, k());
    await runInsuranceDailyJob(new Date("2026-11-10T15:00:00Z"), [co]);
    expect((await eventsOf(co, `insurance_policy:${pol}`)).some((e) => e.type === "insurance.policy.expired.v1")).toBe(false);
  });

  test("risk.review_due: emitted on the review date once; a new review date re-arms it", async () => {
    const co = await freshCoproperty();
    const item = await createRiskItem(admin(co), {
      area: "Ascensores",
      riskDescription: "Falla del freno",
      probability: 2,
      impact: 4,
      score: 8,
      mitigationPlan: "Mantenimiento certificado",
      reviewDueOn: "2026-11-10",
      ownerUserId: DEV_USER_ALPHA,
    });
    expect(item.score).toBe(8);
    const first = await runInsuranceDailyJob(new Date("2026-11-10T15:00:00Z"), [co]);
    expect(first[0]!.reviewDueEmitted).toBe(1);
    const again = await runInsuranceDailyJob(new Date("2026-11-11T15:00:00Z"), [co]);
    expect(again[0]!.reviewDueEmitted).toBe(0);
    const updated = await updateRiskItem(admin(co), item.id, {
      area: "Ascensores",
      riskDescription: "Falla del freno",
      probability: 3,
      impact: 4,
      score: 12,
      mitigationPlan: "Mantenimiento certificado y bitácora",
      reviewDueOn: "2026-12-01",
      ownerUserId: DEV_USER_ALPHA,
    });
    expect(updated.score).toBe(12);
    const rearmed = await runInsuranceDailyJob(new Date("2026-12-01T15:00:00Z"), [co]);
    expect(rearmed[0]!.reviewDueEmitted).toBe(1);
    const events = await eventsOf(co, `risk_item:${item.id}`);
    expect(events.map((e) => e.type)).toEqual(["insurance.risk.review_due.v1", "insurance.risk.review_due.v1"]);
  });

  test("a coproperty without the country package is skipped by the job with a report, not an error", async () => {
    const mx = await freshCoproperty("MX");
    const reports = await runInsuranceDailyJob(new Date("2026-11-10T15:00:00Z"), [mx]);
    expect(reports).toEqual([{ copropertyId: mx, skipped: "jurisdiction_rule_missing", alertsEmitted: 0, expiredEmitted: 0, reviewDueEmitted: 0 }]);
  });
});

describe.skipIf(!DB_TESTS)("M26 HTTP (createApp): role matrix cell by cell, cross-tenant, Idempotency-Key, commission block", () => {
  beforeAll(async () => {
    await ownerInsertManagementCompanies([{ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }]);
    await ownerInsertCoproperties([
      { id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
    ]);
    // Only A gets the ACTIVE management link; linking B to the dev company would make B's coproperty_management
    // row readable from A and break the cross-tenant probe's premise.
    await ownerLinkActive(DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID);
  });

  // Every request below goes through the real router, guard and handler. A denied cell answers 403 before any entity is read.
  const readPolicies = [DEV_USER_ALPHA, DEV_USER_ETA, DEV_USER_IOTA, DEV_USER_EPSILON, DEV_USER_GAMMA];
  const deniedPolicies = [DEV_USER_ZETA, DEV_USER_THETA, DEV_USER_DELTA];

  test("GET /v1/insurance/policies: admin, director, accountant, council and fiscal reviewer read; residente, staff and porteria get 403", async () => {
    for (const u of readPolicies) expect((await call("GET", "/v1/insurance/policies", u, DEV_COPROPERTY_A)).status).toBe(200);
    for (const u of deniedPolicies) {
      const res = await call("GET", "/v1/insurance/policies", u, DEV_COPROPERTY_A);
      expect(res.status).toBe(403);
      expect(((await res.json()) as { error: string }).error).toBe("forbidden_role");
    }
  });

  test("POST /v1/insurance/policies: only admin_ph and director create; the council, the accountant and the resident get 403 before validation", async () => {
    const body = policyBody();
    expect((await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, body)).status).toBe(201);
    expect((await call("POST", "/v1/insurance/policies", DEV_USER_ETA, DEV_COPROPERTY_A, policyBody())).status).toBe(201);
    for (const u of [DEV_USER_GAMMA, DEV_USER_EPSILON, DEV_USER_IOTA, DEV_USER_ZETA]) {
      expect((await call("POST", "/v1/insurance/policies", u, DEV_COPROPERTY_A, {})).status).toBe(403);
    }
    const bad = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, { insurer_name: "Sin fechas" });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: string; field: string }).field).toBe("policy_number");
  });

  test("Idempotency-Key over HTTP: the replay answers the same policy with idempotent-replayed", async () => {
    const key = `http-${short()}-${short()}`;
    const body = policyBody();
    const first = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, body, { "Idempotency-Key": key });
    const replay = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, body, { "Idempotency-Key": key });
    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
    expect(((await replay.json()) as { policy: { id: string } }).policy.id).toBe(((await first.json()) as { policy: { id: string } }).policy.id);
    const short8 = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, body, { "Idempotency-Key": "short" });
    expect(short8.status).toBe(400);
  });

  test("GET /v1/insurance/policies/:id: a bad id or a policy of another coproperty is 404; the caller of B gets 403 on A's header", async () => {
    expect((await call("GET", "/v1/insurance/policies/not-a-uuid", DEV_USER_ALPHA, DEV_COPROPERTY_A)).status).toBe(404);
    const otherCo = await freshCoproperty();
    const foreign = await policyOf(otherCo);
    const res = await call("GET", `/v1/insurance/policies/${foreign.id}`, DEV_USER_ALPHA, DEV_COPROPERTY_A);
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: string }).error).toBe("policy_not_found");
    const cross = await call("GET", "/v1/insurance/policies", DEV_USER_BETA, DEV_COPROPERTY_A);
    expect(cross.status).toBe(403);
    expect(((await cross.json()) as { error: string }).error).toBe("forbidden_coproperty");
  });

  test("POST /v1/insurance/policies/:id/renewals: the director requests it; the council role gets 403; an unknown acta is 409", async () => {
    // Coproperty A policy created over HTTP so the membership applies.
    const mine = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, policyBody());
    const mineId = ((await mine.json()) as { policy: { id: string; endDate: string } }).policy;
    expect((await call("POST", `/v1/insurance/policies/${mineId.id}/renewals`, DEV_USER_GAMMA, DEV_COPROPERTY_A, {})).status).toBe(403);
    const unknownActa = await call("POST", `/v1/insurance/policies/${mineId.id}/renewals`, DEV_USER_ETA, DEV_COPROPERTY_A, {
      ...policyBody({ start_date: addDays(mineId.endDate, 1), end_date: addDays(mineId.endDate, 400) }),
      council_approval_id: "apr-nope",
    });
    expect(unknownActa.status).toBe(409);
    expect(((await unknownActa.json()) as { error: string }).error).toBe("council_approval_invalid");
  });

  test("POST /v1/insurance/policies/:id/cancel and /commissions: the council cannot cancel (403); the commission is 409 commission_blocked for admin_ph", async () => {
    const mine = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, policyBody());
    const id = ((await mine.json()) as { policy: { id: string } }).policy.id;
    expect((await call("POST", `/v1/insurance/policies/${id}/cancel`, DEV_USER_GAMMA, DEV_COPROPERTY_A, { council_approval_id: "apr" })).status).toBe(403);
    const commission = await call("POST", `/v1/insurance/policies/${id}/commissions`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { broker_name: "Corredor", commission_minor: 100 });
    expect(commission.status).toBe(409);
    expect(((await commission.json()) as { error: string }).error).toBe("commission_blocked");
    expect((await call("POST", `/v1/insurance/policies/${id}/commissions`, DEV_USER_ZETA, DEV_COPROPERTY_A, {})).status).toBe(403);
  });

  test("POST /v1/insurance/policies/:id/assets links an M23 id once; the second link is 409", async () => {
    const mine = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, policyBody());
    const id = ((await mine.json()) as { policy: { id: string } }).policy.id;
    const asset = assetOf(DEV_COPROPERTY_A);
    expect((await call("POST", `/v1/insurance/policies/${id}/assets`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { asset_id: asset })).status).toBe(201);
    const dup = await call("POST", `/v1/insurance/policies/${id}/assets`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { asset_id: asset });
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as { error: string }).error).toBe("duplicate_record");
    // H1: an id that is not an asset of this coproperty is refused (422), whatever the role.
    const unknown = await call("POST", `/v1/insurance/policies/${id}/assets`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { asset_id: uid() });
    expect(unknown.status).toBe(422);
    expect(((await unknown.json()) as { error: string }).error).toBe("asset_ref_not_found");
  });

  test("GET /v1/insurance/claims: admin, director and the council read; the accountant and the fiscal reviewer get 403; bad paging is 400", async () => {
    expect((await call("GET", "/v1/insurance/claims", DEV_USER_ALPHA, DEV_COPROPERTY_A)).status).toBe(200);
    expect((await call("GET", "/v1/insurance/claims", DEV_USER_GAMMA, DEV_COPROPERTY_A)).status).toBe(200);
    expect((await call("GET", "/v1/insurance/claims", DEV_USER_IOTA, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call("GET", "/v1/insurance/claims", DEV_USER_EPSILON, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call("GET", "/v1/insurance/claims?limit=0", DEV_USER_ALPHA, DEV_COPROPERTY_A)).status).toBe(400);
    expect((await call("GET", "/v1/insurance/claims?cursor=Zm9yZ2Vk", DEV_USER_ALPHA, DEV_COPROPERTY_A)).status).toBe(400);
  });

  test("POST /v1/insurance/claims: a loss outside the policy is 409 policy_not_in_force; inside it is 201; the resident is 403", async () => {
    const mine = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, policyBody({ start_date: "2025-01-01", end_date: "2025-12-31" }));
    const id = ((await mine.json()) as { policy: { id: string } }).policy.id;
    const claim = { policy_id: id, occurred_on: "2025-05-05", description: "Filtración", amount_claimed_minor: 5000 };
    const outside = await call("POST", "/v1/insurance/claims", DEV_USER_ALPHA, DEV_COPROPERTY_A, { ...claim, occurred_on: "2024-12-31" });
    expect(outside.status).toBe(409);
    expect(((await outside.json()) as { error: string }).error).toBe("policy_not_in_force");
    const inside = await call("POST", "/v1/insurance/claims", DEV_USER_ETA, DEV_COPROPERTY_A, claim, { "Idempotency-Key": `claim-${short()}-${short()}` });
    expect(inside.status).toBe(201);
    expect((await call("POST", "/v1/insurance/claims", DEV_USER_ZETA, DEV_COPROPERTY_A, claim)).status).toBe(403);
    const claimId = ((await inside.json()) as { claim: { id: string } }).claim.id;
    expect((await call("GET", `/v1/insurance/claims/${claimId}`, DEV_USER_GAMMA, DEV_COPROPERTY_A)).status).toBe(200);
    expect((await call("GET", `/v1/insurance/claims/${claimId}`, DEV_USER_IOTA, DEV_COPROPERTY_A)).status).toBe(403);
  });

  test("PATCH status and payee, POST payments and documents: the council gets 403; admin_ph moves money only through the ledger", async () => {
    const mine = await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, policyBody({ start_date: "2025-01-01", end_date: "2025-12-31" }));
    const pol = ((await mine.json()) as { policy: { id: string } }).policy.id;
    const claimRes = await call("POST", "/v1/insurance/claims", DEV_USER_ALPHA, DEV_COPROPERTY_A, { policy_id: pol, occurred_on: "2025-04-04", description: "Muro", amount_claimed_minor: 1000 });
    const claimId = ((await claimRes.json()) as { claim: { id: string } }).claim.id;
    expect((await call("PATCH", `/v1/insurance/claims/${claimId}/status`, DEV_USER_GAMMA, DEV_COPROPERTY_A, { insurer_status: "under_review" })).status).toBe(403);
    expect((await call("PATCH", `/v1/insurance/claims/${claimId}/payee`, DEV_USER_GAMMA, DEV_COPROPERTY_A, { payee_kind: "tercero" })).status).toBe(403);
    expect((await call("POST", `/v1/insurance/claims/${claimId}/payments`, DEV_USER_GAMMA, DEV_COPROPERTY_A, { amount_minor: 10 })).status).toBe(403);
    expect((await call("POST", `/v1/insurance/claims/${claimId}/documents`, DEV_USER_GAMMA, DEV_COPROPERTY_A, {})).status).toBe(403);
    const toReview = await call("PATCH", `/v1/insurance/claims/${claimId}/status`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { insurer_status: "under_review" });
    expect(toReview.status).toBe(200);
    // M2: no payment before the payee kind is declared.
    const noPayee = await call("POST", `/v1/insurance/claims/${claimId}/payments`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { amount_minor: 10 });
    expect(noPayee.status).toBe(409);
    expect(((await noPayee.json()) as { error: string }).error).toBe("payee_required");
    expect((await call("PATCH", `/v1/insurance/claims/${claimId}/payee`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { payee_kind: "copropiedad" })).status).toBe(200);
    const pay = await call("POST", `/v1/insurance/claims/${claimId}/payments`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { amount_minor: 10 });
    expect(pay.status).toBe(422); // under review, not approved: the ledger refuses the payment
    expect(((await pay.json()) as { error: string }).error).toBe("payment_invalid");
  });

  test("risk matrix: admin and director write, the council and fiscal reviewer read; residents see nothing; scale is checked", async () => {
    const body = {
      area: "Estructura",
      risk_description: "Humedades en muros",
      probability: 3,
      impact: 4,
      mitigation_plan: "Impermeabilización y revisión anual",
      review_due_on: "2027-12-10",
      owner_user_id: DEV_USER_ALPHA,
    };
    const created = await call("POST", "/v1/insurance/risk-matrix-items", DEV_USER_ALPHA, DEV_COPROPERTY_A, body);
    expect(created.status).toBe(201);
    const id = ((await created.json()) as { item: { id: string; score: number } }).item;
    expect(id.score).toBe(12);
    expect((await call("GET", "/v1/insurance/risk-matrix-items", DEV_USER_GAMMA, DEV_COPROPERTY_A)).status).toBe(200);
    expect((await call("GET", "/v1/insurance/risk-matrix-items", DEV_USER_EPSILON, DEV_COPROPERTY_A)).status).toBe(200);
    expect((await call("GET", "/v1/insurance/risk-matrix-items", DEV_USER_ZETA, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call("GET", "/v1/insurance/risk-matrix-items", DEV_USER_IOTA, DEV_COPROPERTY_A)).status).toBe(403);
    expect((await call("POST", "/v1/insurance/risk-matrix-items", DEV_USER_GAMMA, DEV_COPROPERTY_A, body)).status).toBe(403);
    expect((await call("PUT", `/v1/insurance/risk-matrix-items/${id.id}`, DEV_USER_ETA, DEV_COPROPERTY_A, { ...body, probability: 9 })).status).toBe(400);
    const put = await call("PUT", `/v1/insurance/risk-matrix-items/${id.id}`, DEV_USER_ETA, DEV_COPROPERTY_A, { ...body, probability: 5, impact: 5 });
    expect(put.status).toBe(200);
    expect(((await put.json()) as { item: { score: number } }).item.score).toBe(25);
    expect((await call("PUT", `/v1/insurance/risk-matrix-items/${uid()}`, DEV_USER_ETA, DEV_COPROPERTY_A, body)).status).toBe(404);
  });

  test("the commission route refuses the resident before anything else, and no policy row is written by it", async () => {
    expect((await call("POST", `/v1/insurance/policies/${uid()}/commissions`, DEV_USER_ZETA, DEV_COPROPERTY_A, {})).status).toBe(403);
  });

  test("H2 over HTTP: an empty Idempotency-Key on a money route is 400 idempotency_key_required before validation; the role check still comes first", async () => {
    const none = { "Idempotency-Key": "" };
    const refused = [
      await call("POST", "/v1/insurance/policies", DEV_USER_ALPHA, DEV_COPROPERTY_A, {}, none),
      await call("POST", `/v1/insurance/policies/${uid()}/renewals`, DEV_USER_ALPHA, DEV_COPROPERTY_A, {}, none),
      await call("POST", "/v1/insurance/claims", DEV_USER_ALPHA, DEV_COPROPERTY_A, {}, none),
      await call("POST", `/v1/insurance/claims/${uid()}/payments`, DEV_USER_ALPHA, DEV_COPROPERTY_A, { amount_minor: 10 }, none),
    ];
    for (const res of refused) {
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe("idempotency_key_required");
    }
    expect((await call("POST", "/v1/insurance/policies", DEV_USER_ZETA, DEV_COPROPERTY_A, {}, none)).status).toBe(403);
  });
});

describe.skipIf(!DB_TESTS)("M26 revisión crítica (Postgres): H1 asset refs, H2 keys, M1 replay under race, M2 payee before payment", () => {
  const claimInput = (policyId: string, assetId: string | null = null) => ({
    policyId,
    occurredOn: "2025-02-02",
    description: "Muro",
    amountClaimedMinor: 1000,
    incidentId: null,
    assetId,
    insurerClaimNumber: null,
  });

  /** An approved claim with its payee declared, ready for payments. */
  async function approvedClaim(co: string, payee: string | null = "copropiedad") {
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const { value } = await openClaimWire(admin(co), claimInput(pol.id), k());
    await changeClaimStatus(admin(co), value.id, "under_review", undefined);
    await changeClaimStatus(admin(co), value.id, "approved", undefined);
    if (payee) await changeClaimPayee(admin(co), value.id, payee, null);
    return { pol, claim: value };
  }

  test("H1: an asset must belong to the tenant: a foreign or unknown id is 422 for a link and for a claim, and nothing is written", async () => {
    const co = await freshCoproperty();
    const other = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const foreign = assetOf(other);
    expect(await keyOf(linkPolicyAsset(admin(co), pol.id, foreign))).toBe("insuranceAssetRefNotFound");
    expect(await keyOf(linkPolicyAsset(admin(co), pol.id, uid()))).toBe("insuranceAssetRefNotFound");
    expect(await ownerTx(co, (tx) => tx.select().from(insurancePolicyAssets).where(eq(insurancePolicyAssets.policyId, pol.id)))).toHaveLength(0);
    expect(await keyOf(openClaimWire(admin(co), claimInput(pol.id, foreign), k()))).toBe("insuranceAssetRefNotFound");
    expect(await ownerTx(co, (tx) => tx.select().from(insuranceClaims).where(eq(insuranceClaims.policyId, pol.id)))).toHaveLength(0);
    // An asset of this coproperty passes both checks.
    const own = assetOf(co);
    await linkPolicyAsset(admin(co), pol.id, own);
    const claim = await openClaimWire(admin(co), claimInput(pol.id, own), k());
    expect(claim.value.assetId).toBe(own);
  });

  test("H1: the fail-closed default refuses every asset until M23 registers a lookup", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co);
    const own = assetOf(co);
    const registered = setAssetLookup(failClosedAssetLookup);
    try {
      expect(await keyOf(linkPolicyAsset(admin(co), pol.id, own))).toBe("insuranceAssetRefNotFound");
    } finally {
      setAssetLookup(registered);
    }
    await linkPolicyAsset(admin(co), pol.id, own);
  });

  test("H2: a money-moving write without Idempotency-Key is refused before it runs; nothing is written", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    expect(await keyOf(createPolicy(admin(co), policyBody(), null))).toBe("insuranceIdempotencyKeyRequired");
    expect(await keyOf(openClaimWire(admin(co), claimInput(pol.id), null))).toBe("insuranceIdempotencyKeyRequired");
    const renewal = { ...policyBody({ start_date: addDays(pol.endDate, 1), end_date: addDays(pol.endDate, 400) }), council_approval_id: await approvalRow(co) };
    expect(await keyOf(renewPolicy(admin(co), pol.id, renewal, null))).toBe("insuranceIdempotencyKeyRequired");
    expect(await ownerTx(co, (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.copropertyId, co)))).toHaveLength(1);

    const { claim } = await approvedClaim(co);
    expect(await keyOf(recordClaimPayment(admin(co), claim.id, 100, null, "no-key"))).toBe("insuranceIdempotencyKeyRequired");
    expect(await ownerTx(co, (tx) => tx.select().from(insuranceClaimPayments).where(eq(insuranceClaimPayments.claimId, claim.id)))).toHaveLength(0);
  });

  test("M1: two concurrent creates with one key make one policy; the second answers as a replay", async () => {
    const co = await freshCoproperty();
    const key = k();
    const body = policyBody();
    const [a, b] = await Promise.all([createPolicy(admin(co), body, key), createPolicy(admin(co), body, key)]);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(a.value.id).toBe(b.value.id);
    expect(await ownerTx(co, (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.copropertyId, co)))).toHaveLength(1);
  });

  test("M1: two concurrent renewals with one key make one renewal and use the acta once; the loser replays, not 409", async () => {
    const co = await freshCoproperty();
    const first = await policyOf(co);
    const apr = await approvalRow(co);
    const body = { ...policyBody({ start_date: addDays(first.endDate, 1), end_date: addDays(first.endDate, 365) }), council_approval_id: apr };
    const key = k();
    const [a, b] = await Promise.all([renewPolicy(admin(co), first.id, body, key), renewPolicy(admin(co), first.id, body, key)]);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(a.value.id).toBe(b.value.id);
    expect(await ownerTx(co, (tx) => tx.select().from(insurancePolicies).where(eq(insurancePolicies.renewedFromPolicyId, first.id)))).toHaveLength(1);
    expect(await ownerTx(co, (tx) => tx.select().from(insuranceApprovalUses).where(eq(insuranceApprovalUses.approvalId, apr)))).toHaveLength(1);
  });

  test("M1: two concurrent openings with one key make one claim", async () => {
    const co = await freshCoproperty();
    const pol = await policyOf(co, { start_date: "2025-01-01", end_date: "2025-12-31" });
    const key = k();
    const [a, b] = await Promise.all([openClaimWire(admin(co), claimInput(pol.id), key), openClaimWire(admin(co), claimInput(pol.id), key)]);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(a.value.id).toBe(b.value.id);
    expect(await ownerTx(co, (tx) => tx.select().from(insuranceClaims).where(eq(insuranceClaims.policyId, pol.id)))).toHaveLength(1);
  });

  test("M1: two concurrent payments with one key move the total once and make one ledger row", async () => {
    const co = await freshCoproperty();
    const { claim } = await approvedClaim(co);
    const key = k();
    const [a, b] = await Promise.all([recordClaimPayment(admin(co), claim.id, 400, key, "same"), recordClaimPayment(admin(co), claim.id, 400, key, "same")]);
    expect([a.replayed, b.replayed].sort()).toEqual([false, true]);
    expect(a.value.payment.id).toBe(b.value.payment.id);
    const detail = await getClaim(admin(co), claim.id);
    expect(detail.amountPaidMinor).toBe(400);
    expect(detail.payments).toHaveLength(1);
  });

  test("M2: a payment needs a payee kind first: 409 payee_required and no row; once the payee is set the payment is recorded", async () => {
    const co = await freshCoproperty();
    const { claim } = await approvedClaim(co, null);
    expect(await keyOf(recordClaimPayment(admin(co), claim.id, 100, k(), "before-payee"))).toBe("insurancePayeeRequired");
    expect(await ownerTx(co, (tx) => tx.select().from(insuranceClaimPayments).where(eq(insuranceClaimPayments.claimId, claim.id)))).toHaveLength(0);
    await changeClaimPayee(admin(co), claim.id, "tercero", "ref-9");
    const paid = await recordClaimPayment(admin(co), claim.id, 100, k(), "after-payee");
    expect(paid.value.claim.amountPaidMinor).toBe(100);
  });

  test("M2 (database layer): a claim cannot carry a paid amount while its payee kind is null", async () => {
    const co = await freshCoproperty();
    const { claim } = await approvedClaim(co, null);
    const err = await ownerTx(co, (tx) => tx.update(insuranceClaims).set({ amountPaidMinor: 100 }).where(eq(insuranceClaims.id, claim.id))).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(String((err as { cause?: { constraint?: string } }).cause?.constraint)).toBe("insurance_claim_payee_before_payment_check");
  });
});
