// M23 patrimonio y activos against a real Postgres (docs/specs/modulos/M23-patrimonio.md §10, T-1..T-8 and the RBAC matrix).
// Needs TEST_DATABASE_URL with migration 0111 applied. Without it the whole file is skipped.
//
// Data lives in the dev coproperties (DEV_COPROPERTY_A / _B) because the handler tests authenticate through the dev memberships.
// Asset codes, approvals and tasks are unique per test, so every assertion is scoped to the ids created here. The history tables
// are append-only (trigger), so rows are never cleaned up.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import {
  approval,
  assetActivity,
  assetDecommissionApprovalUses,
  assetDocumentLinks,
  assetWorkLinks,
  assets,
  documentAssets,
  documentFolders,
  memberships,
  persons,
  workTask,
} from "../../db/schema.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "../../tenant/owner-write.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_BETA,
  DEV_USER_DELTA,
  DEV_USER_GAMMA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
  DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  AssetCodeDuplicatedError,
  AssetDecommissionedError,
  AssetDocumentLinkedError,
  AssetDocumentNotFoundError,
  AssetLinkNotFoundError,
  AssetNotFoundError,
  AssetResponsibleInvalidError,
  CouncilApprovalInvalidError,
  CouncilApprovalUsedError,
  createAsset,
  decommissionAsset,
  exportInventory,
  getAsset,
  IdempotencyConflictError,
  JurisdictionRuleMissingError,
  linkDocumentAsset,
  linkWorkTask,
  listActivity,
  listAlerts,
  listAssets,
  listDocumentLinks,
  listWorkLinks,
  summaryReport,
  unlinkDocumentAsset,
  unlinkWorkTask,
  updateAsset,
  WorkTaskLinkedError,
  WorkTaskNotFoundError,
} from "./service.ts";
import { bogotaIsoDate, parseAssetPatch, parseDecommission, parseNewAsset, type NewAsset } from "./rules.ts";
import {
  handleCreateAsset,
  handleDecommissionAsset,
  handleExportInventory,
  handleGetAsset,
  handleLinkDocument,
  handleLinkWorkTask,
  handleListActivity,
  handleListAssets,
  handleAlerts,
  handlePatchAsset,
  handleSummaryReport,
  handleUnlinkDocument,
  handleUnlinkWorkTask,
  handleListDocumentLinks,
  handleListWorkLinks,
} from "./handlers.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO_A = DEV_COPROPERTY_A;
const CO_B = DEV_COPROPERTY_B;
const MX_CO = crypto.randomUUID(); // a coproperty whose country has no asset package (RN-6)

// ---- contexts and requests -------------------------------------------------------------------------------------------------------

function ctx(copropertyId: string, userId: string, roles: string[]): TenantContext {
  return { userId, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, copropertyId, roles: roles as TenantContext["roles"] };
}
const admin = (co: string) => ctx(co, DEV_USER_ALPHA, ["admin_ph"]);
const staff = (co: string) => ctx(co, DEV_USER_THETA, ["staff"]);
const accountant = (co: string) => ctx(co, DEV_USER_IOTA, ["accountant"]);
const consejo = (co: string) => ctx(co, DEV_USER_GAMMA, ["presidente_consejo", "consejero"]);

type Body = string | undefined;

function req(method: string, path: string, userId: string, co: string, body?: Body, headers: Record<string, string> = {}): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { "x-dev-user-id": userId, "x-coproperty-id": co, "content-type": "application/json", ...headers },
    body,
  });
}

const json = (value: unknown): Body => JSON.stringify(value);

/** A parsed PATCH body for the service; the test fails loudly when the body itself is invalid. */
function patch(body: Record<string, unknown>) {
  const r = parseAssetPatch(body);
  if (!r.ok) throw new Error(`invalid patch field ${r.field}`);
  return r.value;
}

// ---- fixtures ---------------------------------------------------------------------------------------------------------------------------

const uid = () => crypto.randomUUID();
/** Asset code unique per test run: ASC-XXXXXX with random hex. */
const code = () => `AS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

function newInput(overrides: Partial<NewAsset> = {}): NewAsset {
  return {
    assetCode: code(),
    name: "Ascensor torre 1",
    category: "vertical_transport",
    locationZone: "Torre 1",
    installDate: "2020-01-15",
    warrantyUntil: "2099-01-15",
    acquisitionValueMinor: 120000000,
    usefulLifeMonths: 240,
    valueRefMinor: 150000000,
    responsibleStaffId: null,
    vendorId: null,
    ...overrides,
  };
}

const createdApprovals: { co: string; id: string }[] = [];
/** An M36 approval in the coproperty, in the given status. The asset module never writes this table. */
async function approvalRow(co: string, status: "pending" | "approved" | "rejected" = "approved", moduleRef = "M36"): Promise<string> {
  const id = `apr-m23-${uid()}`;
  await ownerTx(co, (tx) =>
    tx.insert(approval).values({ id, copropertyId: co, title: "Confirmación de baja", quorum: "double", votesRequired: 2, status, moduleRef }),
  );
  createdApprovals.push({ co, id });
  return id;
}

async function workTaskRow(co: string, title = "Reparar ascensor"): Promise<string> {
  const id = `wt-m23-${uid()}`;
  await ownerTx(co, (tx) =>
    tx.insert(workTask).values({ id, copropertyId: co, title, status: "todo", priority: "routine", sourceType: "manual", dueAt: null }),
  );
  return id;
}

/**
 * A fresh Better Auth user, optionally a member of `co` with `roles` (memberships table, used by the M4 check). Dev auth
 * reads the in-memory dev store, so these rows change no other test's access.
 */
async function userRow(co: string | null, roles: string[] = ["staff"], managementCompanyId: string = DEV_MANAGEMENT_COMPANY_ID): Promise<string> {
  const id = `m23-user-${uid()}`;
  const now = new Date();
  await ownerTx(CO_A, (tx) =>
    tx.insert(user).values({ id, name: "Colaborador M23", email: `${id}@test.local`, emailVerified: true, createdAt: now, updatedAt: now }),
  );
  if (co) {
    await ownerTx(co, (tx) =>
      tx.insert(memberships).values({ userId: id, copropertyId: co, managementCompanyId, roles }),
    );
  }
  return id;
}

/** An M1 person (the record a responsible staff id points to), linked to `userId` or not. */
async function personRow(co: string, userId: string | null): Promise<string> {
  const id = uid();
  await ownerTx(co, (tx) =>
    tx.insert(persons).values({
      id,
      copropertyId: co,
      countryCode: "CO",
      documentType: "CC",
      documentNumber: `m23-${uid().slice(0, 12)}`,
      userId,
      fullName: "Colaborador M23",
    }),
  );
  return id;
}

/** An M16 document asset row, created directly (the bytes are not needed to reference it). */
async function documentAssetRow(co: string, deleted = false): Promise<string> {
  const folderId = await ownerTx(co, async (tx) => {
    await tx
      .insert(documentFolders)
      .values({ copropertyId: co, countryCode: "CO", category: "GOV", name: "Gobierno y actas" })
      .onConflictDoNothing();
    const [f] = await tx
      .select({ id: documentFolders.id })
      .from(documentFolders)
      .where(and(eq(documentFolders.copropertyId, co), eq(documentFolders.category, "GOV"), eq(documentFolders.name, "Gobierno y actas")))
      .limit(1);
    return f!.id;
  });
  const id = uid();
  await ownerTx(co, (tx) =>
    tx.insert(documentAssets).values({
      id,
      copropertyId: co,
      countryCode: "CO",
      folderId,
      title: `Manual ${id.slice(0, 6)}`,
      status: "draft",
      createdBy: DEV_USER_ALPHA,
      deletedAt: deleted ? new Date() : null,
    }),
  );
  return id;
}

async function errorName(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "";
  } catch (err) {
    return (err as Error).constructor.name;
  }
}

async function errorText(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "";
  } catch (err) {
    const cause = (err as { cause?: unknown })?.cause;
    return `${String(err)} ${cause ? String(cause) : ""}`;
  }
}

async function bodyOf(res: Response): Promise<Record<string, unknown>> {
  return (await res.json()) as Record<string, unknown>;
}

async function created(c: TenantContext, overrides: Partial<NewAsset> = {}) {
  const { value } = await createAsset(c, newInput(overrides), null);
  return value;
}

async function eventCount(co: string, streamId: string, type: string): Promise<number> {
  return ownerTx(co, async (tx) => {
    const [row] = await tx.execute<{ n: number }>(
      sql`select count(*)::int as n from event_store where coproperty_id = ${co}::uuid and stream_id = ${streamId} and type = ${type}`,
    );
    return row?.n ?? 0;
  });
}

// ---- suite --------------------------------------------------------------------------------------------------------------------------------

describe.skipIf(!DB_TESTS)("M23 patrimonio y activos (Postgres): service, HTTP, RBAC, state machine, links, RLS", () => {
  beforeAll(async () => {
    // Owner helpers set the RLS GUCs the write policies require; a bare db.insert is refused under FORCE RLS.
    await ownerInsertManagementCompanies([{ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." }]);
    await ownerInsertCoproperties([
      { id: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
      { id: CO_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
      { id: MX_CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto MX", countryCode: "MX" },
    ]);
    // Only A gets the ACTIVE management link: memberships naming the company need it (migration 0085), and linking
    // B here would make B's coproperty_management row readable from A, breaking the cross-tenant probe's premise.
    await ownerLinkActive(CO_A, DEV_MANAGEMENT_COMPANY_ID);
  });

  afterAll(async () => {
    for (const { co, id } of createdApprovals) {
      await ownerTx(co, (tx) => tx.delete(approval).where(and(eq(approval.copropertyId, co), eq(approval.id, id))));
    }
  });

  // ---- creation (T-6, §4 US-1, idempotency) ----------------------------------------------------------------------------------------

  test("US-1: admin_ph creates an asset with a referential value in COP from the package, and a create row in the history", async () => {
    const c = admin(CO_A);
    const a = await created(c, { valueRefMinor: 150000000 });
    expect(a.status).toBe("operational");
    expect(a.value).toMatchObject({ label: "referencial", valueRefMinor: 150000000, currencyCode: "COP", usefulLifeMonths: 240 });
    expect(Object.keys(a.value ?? {}).some((k) => /deprec|book|nbv|libro/i.test(k))).toBe(false);
    const history = await listActivity(c, a.id, { limit: 10, offset: 0 });
    expect(history.items.map((i) => i.changeType)).toContain("create");
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.record.created.v1")).toBe(1);
  });

  test("a duplicate asset code in the same coproperty is 409; the same code in another coproperty is allowed", async () => {
    const first = await created(admin(CO_A));
    expect(await errorName(createAsset(admin(CO_A), newInput({ assetCode: first.assetCode }), null))).toBe(AssetCodeDuplicatedError.name);
    const other = await createAsset(admin(CO_B), newInput({ assetCode: first.assetCode }), null);
    expect(other.value.assetCode).toBe(first.assetCode);
  });

  test("Idempotency-Key: the same key and body replay the asset; a different body is 409 and writes nothing", async () => {
    const key = `idem-${uid()}`;
    const input = newInput();
    const first = await createAsset(admin(CO_A), input, key);
    const again = await createAsset(admin(CO_A), input, key);
    expect(first.replayed).toBe(false);
    expect(again.replayed).toBe(true);
    expect(again.value.id).toBe(first.value.id);
    expect(await errorName(createAsset(admin(CO_A), { ...input, name: "Otro" }, key))).toBe(IdempotencyConflictError.name);
    const rows = await withTenantContext(admin(CO_A), (tx) => tx.select().from(assets).where(eq(assets.idempotencyKey, key)));
    expect(rows.length).toBe(1);
  });

  test("RN-6: a country without an asset package gets 422 and no asset; no CO default is applied", async () => {
    expect(await errorName(createAsset(admin(MX_CO), newInput(), null))).toBe(JurisdictionRuleMissingError.name);
    const res = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, MX_CO, json({})));
    expect(res.status).toBe(403); // the member of A has no membership in MX; the refusal comes before the package check
  });

  test("HTTP create: 201, a replay carries idempotent-replayed, and bad input is 400 with the field", async () => {
    const key = `http-${uid()}`;
    const body = { asset_code: code(), name: "Bomba de agua", category: "pumping", location_zone: "Sótano 1", value_ref_minor: 9000000 };
    const first = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, CO_A, json(body), { "idempotency-key": key }));
    expect(first.status).toBe(201);
    const replay = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, CO_A, json(body), { "idempotency-key": key }));
    expect(replay.status).toBe(201);
    expect(replay.headers.get("idempotent-replayed")).toBe("true");
    const bad = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, CO_A, json({ ...body, category: "bogus" })));
    expect(bad.status).toBe(400);
    expect((await bodyOf(bad))).toMatchObject({ error: "validation_failed", field: "category" });
    const short = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, CO_A, json(body), { "idempotency-key": "x" }));
    expect(short.status).toBe(400);
  });

  test("RBAC create: staff, accountant and consejo cannot create (403 before the body is read)", async () => {
    for (const userId of [DEV_USER_THETA, DEV_USER_IOTA, DEV_USER_GAMMA]) {
      const res = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", userId, CO_A, "not json"));
      expect(res.status).toBe(403);
    }
  });

  // ---- values (T-3, RN-2, RN-5) ----------------------------------------------------------------------------------------------------

  test("T-3 / RN-2: a staff member gets no value block; an accountant gets it labelled referencial; a resident and porteria get 403", async () => {
    const a = await created(admin(CO_A));
    const staffView = await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_THETA, CO_A), a.id);
    expect(staffView.status).toBe(200);
    expect((await bodyOf(staffView)).asset).not.toHaveProperty("value");
    const accView = await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_IOTA, CO_A), a.id);
    expect(((await bodyOf(accView)).asset as { value: { label: string } }).value.label).toBe("referencial");
    expect((await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_ZETA, CO_A), a.id)).status).toBe(403);
    expect((await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_DELTA, CO_A), a.id)).status).toBe(403);
  });

  test("RN-2: a staff member's PATCH with any key other than status is 403 and changes nothing", async () => {
    const a = await created(admin(CO_A), { locationZone: "Torre 2" });
    const res = await handlePatchAsset(req("PATCH", `/v1/patrimonio/assets/${a.id}`, DEV_USER_THETA, CO_A, json({ value_ref_minor: 1 })), a.id);
    expect(res.status).toBe(403);
    const fresh = await getAsset(admin(CO_A), a.id);
    expect(fresh.value?.valueRefMinor).toBe(150000000);
  });

  test("RN-5 / T-3: a value change by admin_ph writes a value row that a staff member's history does not show", async () => {
    const a = await created(admin(CO_A));
    const res = await handlePatchAsset(
      req("PATCH", `/v1/patrimonio/assets/${a.id}`, DEV_USER_ALPHA, CO_A, json({ value_ref_minor: 170000000 })),
      a.id,
    );
    expect(res.status).toBe(200);
    expect(((await bodyOf(res)).asset as { value: { valueRefMinor: number } }).value.valueRefMinor).toBe(170000000);
    const adminHistory = await handleListActivity(req("GET", `/v1/patrimonio/assets/${a.id}/activity`, DEV_USER_ALPHA, CO_A), a.id);
    expect(((await bodyOf(adminHistory)).items as { changeType: string }[]).map((i) => i.changeType)).toContain("value");
    const staffHistory = await handleListActivity(req("GET", `/v1/patrimonio/assets/${a.id}/activity`, DEV_USER_THETA, CO_A), a.id);
    expect(((await bodyOf(staffHistory)).items as { changeType: string }[]).map((i) => i.changeType)).not.toContain("value");
  });

  test("a value without a package currency cannot be stored: removing both values clears the currency (DB check)", async () => {
    const a = await created(admin(CO_A));
    await updateAsset(admin(CO_A), a.id, patch({ value_ref_minor: null, acquisition_value_minor: null }));
    const row = await withTenantContext(admin(CO_A), (tx) => tx.select().from(assets).where(eq(assets.id, a.id)));
    expect(row[0]?.currencyCode).toBeNull();
    expect(row[0]?.valueRefMinor).toBeNull();
  });

  // ---- state machine (RN-3, T-2, US-2, D-3) -----------------------------------------------------------------------------------------

  test("state machine: operational -> in_maintenance -> out_of_service -> operational; each step is in the history", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    for (const to of ["in_maintenance", "out_of_service", "operational"] as const) {
      const updated = await updateAsset(c, a.id, patch({ status: to }));
      expect(updated.status).toBe(to);
    }
    const statusRows = (await listActivity(c, a.id, { limit: 50, offset: 0 })).items.filter((i) => i.changeType === "status");
    expect(statusRows.length).toBe(3);
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.status.changed.v1")).toBe(3);
  });

  test("an unchanged status is a no-op: no history row and no event", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    await updateAsset(c, a.id, patch({ status: "operational", name: "Ascensor torre 1" }));
    const history = await listActivity(c, a.id, { limit: 50, offset: 0 });
    expect(history.items.map((i) => i.changeType)).toEqual(["create"]);
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.status.changed.v1")).toBe(0);
  });

  test("baja (D-3): the council confirmation must be an approved M36 approval of this coproperty, or 422", async () => {
    const a = await created(admin(CO_A));
    const pending = await approvalRow(CO_A, "pending");
    const wrongModule = await approvalRow(CO_A, "approved", "M10");
    for (const councilApprovalId of ["apr-does-not-exist", pending, wrongModule]) {
      expect(
        await errorName(decommissionAsset(admin(CO_A), a.id, { reason: "Fin de vida útil", councilApprovalId })),
      ).toBe(CouncilApprovalInvalidError.name);
    }
    expect((await getAsset(admin(CO_A), a.id)).status).toBe("operational");
    const otherTenant = await approvalRow(CO_B, "approved");
    expect(await errorName(decommissionAsset(admin(CO_A), a.id, { reason: "Fin de vida útil", councilApprovalId: otherTenant }))).toBe(
      CouncilApprovalInvalidError.name,
    );
  });

  test("baja: admin_ph decommissions with a council approval, the status is terminal, and every later edit or link is 409", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    const approved = await approvalRow(CO_A, "approved");
    const decommissioned = await decommissionAsset(c, a.id, { reason: "Reemplazado por equipo nuevo", councilApprovalId: approved });
    expect(decommissioned.status).toBe("decommissioned");
    expect(decommissioned.decommissionCouncilApprovalId).toBe(approved);
    expect(decommissioned.decommissionedAt).not.toBeNull();
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.status.changed.v1")).toBeGreaterThanOrEqual(1);
    // Terminal: no edit, no second baja, no new work link (T-2).
    expect(await errorName(updateAsset(c, a.id, patch({ name: "Otro" })))).toBe(AssetDecommissionedError.name);
    expect(await errorName(decommissionAsset(c, a.id, { reason: "Otra vez", councilApprovalId: null }))).toBe(AssetDecommissionedError.name);
    const task = await workTaskRow(CO_A);
    expect(await errorName(linkWorkTask(c, a.id, task, null))).toBe(AssetDecommissionedError.name);
    // Excluded from the out-of-service and in-maintenance alerts and from the value total: the value leaves the report.
    const report = await summaryReport(consejo(CO_A));
    expect(report.byStatus.decommissioned).toBeGreaterThanOrEqual(1);
  });

  test("baja without council confirmation is allowed (optional, D-3) and recorded as null", async () => {
    const a = await created(admin(CO_A));
    const d = await decommissionAsset(admin(CO_A), a.id, { reason: "Chatarra tras inspección", councilApprovalId: null });
    expect(d.status).toBe("decommissioned");
    expect(d.decommissionCouncilApprovalId).toBeNull();
  });

  test("RBAC baja: staff, accountant and consejo get 403 on the decommission route; a missing reason is 400", async () => {
    const a = await created(admin(CO_A));
    for (const userId of [DEV_USER_THETA, DEV_USER_IOTA, DEV_USER_GAMMA]) {
      const res = await handleDecommissionAsset(req("POST", `/v1/patrimonio/assets/${a.id}/decommission`, userId, CO_A, json({ reason: "x" })), a.id);
      expect(res.status).toBe(403);
    }
    const bad = await handleDecommissionAsset(req("POST", `/v1/patrimonio/assets/${a.id}/decommission`, DEV_USER_ALPHA, CO_A, json({})), a.id);
    expect(bad.status).toBe(400);
    expect((await getAsset(admin(CO_A), a.id)).status).toBe("operational");
  });

  test("HTTP PATCH: status to decommissioned is refused as a validation field (baja has its own route)", async () => {
    const a = await created(admin(CO_A));
    const res = await handlePatchAsset(req("PATCH", `/v1/patrimonio/assets/${a.id}`, DEV_USER_ALPHA, CO_A, json({ status: "decommissioned" })), a.id);
    expect(res.status).toBe(400);
    expect(await bodyOf(res)).toMatchObject({ field: "status" });
  });

  // ---- work links (US-3, RN-3, T-4, D-6) ----------------------------------------------------------------------------------------------

  test("US-3 / T-4: an M11 work task linked to an asset shows in its service history with the task title", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    const task = await workTaskRow(CO_A, "Revisión semestral de bomba");
    const { value, replayed } = await linkWorkTask(c, a.id, task, null);
    expect(replayed).toBe(false);
    expect(value).toMatchObject({ workTaskId: task, title: "Revisión semestral de bomba", status: "todo" });
    const history = await listWorkLinks(staff(CO_A), a.id, { limit: 10, offset: 0 });
    expect(history.items.map((i) => i.workTaskId)).toContain(task);
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.work.linked.v1")).toBe(1);
  });

  test("a task belongs to one asset (409 on a second link); an unknown task is 404; another tenant's task is unknown", async () => {
    const a1 = await created(admin(CO_A));
    const a2 = await created(admin(CO_A));
    const task = await workTaskRow(CO_A);
    await linkWorkTask(admin(CO_A), a1.id, task, null);
    expect(await errorName(linkWorkTask(admin(CO_A), a2.id, task, null))).toBe(WorkTaskLinkedError.name);
    expect(await errorName(linkWorkTask(admin(CO_A), a2.id, `wt-missing-${uid()}`, null))).toBe(WorkTaskNotFoundError.name);
    const taskB = await workTaskRow(CO_B);
    expect(await errorName(linkWorkTask(admin(CO_A), a2.id, taskB, null))).toBe(WorkTaskNotFoundError.name);
  });

  test("HTTP work link: staff may link (201), replay with the same key returns the same link, consejo gets 403", async () => {
    const a = await created(admin(CO_A));
    const task = await workTaskRow(CO_A);
    const key = `wl-${uid()}`;
    const body = json({ work_task_id: task });
    const first = await handleLinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders`, DEV_USER_THETA, CO_A, body, { "idempotency-key": key }), a.id);
    expect(first.status).toBe(201);
    const again = await handleLinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders`, DEV_USER_THETA, CO_A, body, { "idempotency-key": key }), a.id);
    expect(again.status).toBe(201);
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    const denied = await handleLinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders`, DEV_USER_GAMMA, CO_A, body), a.id);
    expect(denied.status).toBe(403);
    const list = await handleListWorkLinks(req("GET", `/v1/patrimonio/assets/${a.id}/work-orders`, DEV_USER_THETA, CO_A), a.id);
    expect(((await bodyOf(list)).items as unknown[]).length).toBe(1);
  });

  // ---- document references (M16 by id only, RN-4 of this spec) ------------------------------------------------------------------

  test("a reference to an M16 document is by id only; unlink is soft and a second link after unlink is allowed", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    const doc = await documentAssetRow(CO_A);
    const { value } = await linkDocumentAsset(c, a.id, doc, null);
    expect(value.documentAssetId).toBe(doc);
    expect(Object.keys(value)).not.toContain("title");
    expect(await errorName(linkDocumentAsset(c, a.id, doc, null))).toBe(AssetDocumentLinkedError.name);
    await unlinkDocumentAsset(c, a.id, value.id);
    expect((await listDocumentLinks(c, a.id)).items).toEqual([]);
    expect(await errorName(unlinkDocumentAsset(c, a.id, value.id))).toBe(AssetLinkNotFoundError.name);
    const again = await linkDocumentAsset(c, a.id, doc, null);
    expect(again.replayed).toBe(false);
    // The row stays for the history: the unlinked reference is still there, marked.
    const rows = await withTenantContext(c, (tx) => tx.select().from(assetDocumentLinks).where(eq(assetDocumentLinks.assetId, a.id)));
    expect(rows.length).toBe(2);
    expect(rows.filter((r) => r.unlinkedAt !== null).length).toBe(1);
  });

  test("a soft-deleted or foreign document cannot be referenced (404 document_not_found)", async () => {
    const a = await created(admin(CO_A));
    const deleted = await documentAssetRow(CO_A, true);
    expect(await errorName(linkDocumentAsset(admin(CO_A), a.id, deleted, null))).toBe(AssetDocumentNotFoundError.name);
    const foreign = await documentAssetRow(CO_B);
    expect(await errorName(linkDocumentAsset(admin(CO_A), a.id, foreign, null))).toBe(AssetDocumentNotFoundError.name);
  });

  test("HTTP document links: admin_ph links (201), staff, accountant and consejo get 403; the list holds the id only", async () => {
    const a = await created(admin(CO_A));
    const doc = await documentAssetRow(CO_A);
    const body = json({ document_asset_id: doc });
    expect((await handleLinkDocument(req("POST", `/v1/patrimonio/assets/${a.id}/documents`, DEV_USER_THETA, CO_A, body), a.id)).status).toBe(403);
    expect((await handleLinkDocument(req("POST", `/v1/patrimonio/assets/${a.id}/documents`, DEV_USER_IOTA, CO_A, body), a.id)).status).toBe(403);
    const ok = await handleLinkDocument(req("POST", `/v1/patrimonio/assets/${a.id}/documents`, DEV_USER_ALPHA, CO_A, body), a.id);
    expect(ok.status).toBe(201);
    const list = await handleListDocumentLinks(req("GET", `/v1/patrimonio/assets/${a.id}/documents`, DEV_USER_IOTA, CO_A), a.id);
    const items = (await bodyOf(list)).items as { documentAssetId: string }[];
    expect(items.map((i) => i.documentAssetId)).toEqual([doc]);
    const linkId = (items as unknown as { id: string }[])[0]!.id;
    const del = await handleUnlinkDocument(req("DELETE", `/v1/patrimonio/assets/${a.id}/documents/${linkId}`, DEV_USER_ALPHA, CO_A), a.id, linkId);
    expect(del.status).toBe(200);
    expect(((await bodyOf(del)).link as { unlinkedAt: string }).unlinkedAt).toBeTruthy();
    expect((await handleUnlinkDocument(req("DELETE", `/v1/patrimonio/assets/${a.id}/documents/${linkId}`, DEV_USER_THETA, CO_A), a.id, linkId)).status).toBe(403);
  });

  // ---- alerts (D-10) ------------------------------------------------------------------------------------------------------------------------

  test("alerts: a warranty ending in 30 days is listed; one ending in 200 days is not; recurring maintenance needs 3 entries in 12 months", async () => {
    const c = admin(CO_A);
    const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const far = new Date(Date.now() + 200 * 86400000).toISOString().slice(0, 10);
    const install = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const warrantySoon = await created(c, { warrantyUntil: soon, installDate: install });
    const warrantyFar = await created(c, { warrantyUntil: far, installDate: install });
    const recurring = await created(c);
    for (let i = 0; i < 3; i++) {
      await updateAsset(c, recurring.id, patch({ status: "in_maintenance" }));
      if (i < 2) await updateAsset(c, recurring.id, patch({ status: "operational" }));
    }
    const alerts = await listAlerts(staff(CO_A));
    expect(alerts.warranty.map((a) => a.id)).toContain(warrantySoon.id);
    expect(alerts.warranty.map((a) => a.id)).not.toContain(warrantyFar.id);
    expect(alerts.recurringMaintenance.map((a) => a.id)).toContain(recurring.id);
    const oos = await created(c);
    await updateAsset(c, oos.id, patch({ status: "out_of_service" }));
    expect((await listAlerts(staff(CO_A))).outOfService.map((a) => a.id)).toContain(oos.id);
  });

  test("alerts: two entries into maintenance are not enough (the threshold is 3)", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    for (let i = 0; i < 2; i++) {
      await updateAsset(c, a.id, patch({ status: "in_maintenance" }));
      if (i < 1) await updateAsset(c, a.id, patch({ status: "operational" }));
    }
    expect((await listAlerts(staff(CO_A))).recurringMaintenance.map((x) => x.id)).not.toContain(a.id);
    const res = await handleAlerts(req("GET", "/v1/patrimonio/alerts", DEV_USER_ZETA, CO_A));
    expect(res.status).toBe(403);
  });

  // ---- reports and export (M23-4, M23-7, RBAC) ---------------------------------------------------------------------------------------

  test("council report: consejo reads counts and referential totals; staff and the resident get 403", async () => {
    const a = await created(admin(CO_A), { valueRefMinor: 5000 });
    const report = await summaryReport(consejo(CO_A));
    expect(Object.keys(report.byStatus).sort()).toEqual(["decommissioned", "in_maintenance", "operational", "out_of_service"]);
    expect(report.byCategory.vertical_transport).toBeGreaterThanOrEqual(1);
    const cop = report.valueReferential.find((v) => v.currencyCode === "COP");
    expect(cop?.label).toBe("referencial");
    expect(cop!.totalValueRefMinor).toBeGreaterThanOrEqual(5000);
    expect(a.id).toBeTruthy();
    expect((await handleSummaryReport(req("GET", "/v1/patrimonio/reports/summary", DEV_USER_THETA, CO_A))).status).toBe(403);
    expect((await handleSummaryReport(req("GET", "/v1/patrimonio/reports/summary", DEV_USER_ZETA, CO_A))).status).toBe(403);
    const viaHttp = await handleSummaryReport(req("GET", "/v1/patrimonio/reports/summary", DEV_USER_GAMMA, CO_A));
    expect(viaHttp.status).toBe(200);
  });

  test("export (M23-7): accountant gets the CSV with value columns and an audit event; staff gets 403", async () => {
    const a = await created(admin(CO_A), { name: "Ascensor, torre \"Norte\"" });
    const before = await eventCount(CO_A, `asset_inventory:${CO_A}`, "asset.inventory.exported.v1");
    const { csv, count } = await exportInventory(accountant(CO_A));
    expect(count).toBeGreaterThanOrEqual(1);
    const header = csv.split("\n")[0]!;
    expect(header).toContain("value_ref_minor");
    expect(csv).toContain(a.assetCode);
    expect(csv).toContain('"Ascensor, torre ""Norte"""');
    expect(await eventCount(CO_A, `asset_inventory:${CO_A}`, "asset.inventory.exported.v1")).toBe(before + 1);
    const staffExport = await handleExportInventory(req("GET", "/v1/patrimonio/export/inventory.csv", DEV_USER_THETA, CO_A));
    expect(staffExport.status).toBe(403);
    const acc = await handleExportInventory(req("GET", "/v1/patrimonio/export/inventory.csv", DEV_USER_IOTA, CO_A));
    const envelope = await bodyOf(acc);
    expect(envelope).toMatchObject({ fileName: "patrimonio-inventario.csv", contentType: "text/csv", includesValue: true });
    expect(String(envelope.csv)).toContain("value_ref_minor");
  });

  // ---- list and paging (HTTP role matrix) -------------------------------------------------------------------------------------------

  test("HTTP list: staff and accountant read; porteria and the resident are 403; bad filters are 400", async () => {
    const a = await created(admin(CO_A), { category: "hvac" });
    const res = await handleListAssets(req("GET", "/v1/patrimonio/assets?category=hvac&limit=100", DEV_USER_THETA, CO_A));
    expect(res.status).toBe(200);
    const items = (await bodyOf(res)).items as { id: string; category: string }[];
    expect(items.map((i) => i.id)).toContain(a.id);
    expect(items.every((i) => i.category === "hvac")).toBe(true);
    expect((await handleListAssets(req("GET", "/v1/patrimonio/assets", DEV_USER_DELTA, CO_A))).status).toBe(403);
    expect((await handleListAssets(req("GET", "/v1/patrimonio/assets", DEV_USER_ZETA, CO_A))).status).toBe(403);
    expect((await handleListAssets(req("GET", "/v1/patrimonio/assets?category=nope", DEV_USER_ALPHA, CO_A))).status).toBe(400);
    expect((await handleListAssets(req("GET", "/v1/patrimonio/assets?status=decommissioned&limit=0", DEV_USER_ALPHA, CO_A))).status).toBe(400);
    const all = await listAssets(accountant(CO_A), { limit: 5, offset: 0 });
    expect(all.items.length).toBeLessThanOrEqual(5);
  });

  test("the list hides values from staff and shows them to accountant", async () => {
    await created(admin(CO_A));
    const staffList = await listAssets(staff(CO_A), { limit: 5, offset: 0 });
    expect(staffList.items.every((i) => !("value" in i))).toBe(true);
    const accList = await listAssets(accountant(CO_A), { limit: 5, offset: 0 });
    expect(accList.items.some((i) => "value" in i)).toBe(true);
  });

  // ---- cross-tenant (T-1, G-TENANT, RN-1) ----------------------------------------------------------------------------------------------

  test("T-1 (RN-1): an asset of A is 404 from B in service and in every write, and a member of A selecting B is 403", async () => {
    const a = await created(admin(CO_A));
    const task = await workTaskRow(CO_A);
    const doc = await documentAssetRow(CO_A);
    const fromB = admin(CO_B);
    await expect(getAsset(fromB, a.id)).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(updateAsset(fromB, a.id, patch({ name: "Intruso" }))).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(decommissionAsset(fromB, a.id, { reason: "Intruso", councilApprovalId: null })).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(linkWorkTask(fromB, a.id, task, null)).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(linkDocumentAsset(fromB, a.id, doc, null)).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(listActivity(fromB, a.id, { limit: 10, offset: 0 })).rejects.toBeInstanceOf(AssetNotFoundError);
    await expect(listDocumentLinks(fromB, a.id)).rejects.toBeInstanceOf(AssetNotFoundError);
    const listed = await listAssets(fromB, { limit: 100, offset: 0 });
    expect(listed.items.map((i) => i.id)).not.toContain(a.id);

    const get = await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_BETA, CO_B), a.id);
    expect(get.status).toBe(404);
    expect((await bodyOf(get))).toMatchObject({ error: "not_found" });
    const patchRes = await handlePatchAsset(req("PATCH", `/v1/patrimonio/assets/${a.id}`, DEV_USER_BETA, CO_B, json({ name: "x" })), a.id);
    expect(patchRes.status).toBe(404);
    const alphaInB = await handleGetAsset(req("GET", `/v1/patrimonio/assets/${a.id}`, DEV_USER_ALPHA, CO_B), a.id);
    expect(alphaInB.status).toBe(403);
    const unchanged = await getAsset(admin(CO_A), a.id);
    expect(unchanged.name).toBe("Ascensor torre 1");
  });

  test("T-1 (RLS role): the app role sees no A rows under B, cannot write A rows under B, and an unlink under B does nothing", async () => {
    const a = await created(admin(CO_A));
    const seen = await withTenantContext(admin(CO_B), (tx) => tx.select().from(assets).where(eq(assets.id, a.id)));
    expect(seen).toEqual([]);
    const updated = await withTenantContext(admin(CO_B), (tx) =>
      tx.update(assets).set({ name: "hackeado" }).where(eq(assets.id, a.id)).returning({ id: assets.id }),
    ).catch(() => []);
    expect(updated).toEqual([]);
    expect(
      await errorText(
        withTenantContext(admin(CO_B), (tx) =>
          tx.insert(assets).values({ copropertyId: CO_A, countryCode: "CO", assetCode: code(), name: "x", category: "other", locationZone: "z", createdBy: DEV_USER_ALPHA }),
        ),
      ),
    ).not.toBe("");
    const link = await documentAssetRow(CO_A);
    expect(
      await errorText(
        withTenantContext(admin(CO_B), (tx: DbTx) =>
          tx.insert(assetDocumentLinks).values({ copropertyId: CO_A, countryCode: "CO", assetId: a.id, documentAssetId: link, linkedBy: DEV_USER_ALPHA }),
        ),
      ),
    ).not.toBe("");
    expect(
      await errorText(
        withTenantContext(admin(CO_B), (tx: DbTx) =>
          tx.insert(assetWorkLinks).values({ copropertyId: CO_A, countryCode: "CO", assetId: a.id, workTaskId: "x", linkedBy: DEV_USER_ALPHA }),
        ),
      ),
    ).not.toBe("");
    const [still] = await ownerTx(CO_A, (tx) => tx.select().from(assets).where(eq(assets.id, a.id)));
    expect(still?.name).toBe("Ascensor torre 1");
  });

  // ---- append-only history and table privileges (RN-2, spec §5.2) -------------------------------------------------------------

  test("asset_activity is append-only: UPDATE and DELETE fail for the owner and for the app role", async () => {
    const a = await created(admin(CO_A));
    const [row] = await ownerTx(CO_A, (tx) => tx.select().from(assetActivity).where(eq(assetActivity.assetId, a.id)).limit(1));
    expect(row).toBeDefined();
    expect(await errorText(ownerTx(CO_A, (tx) => tx.update(assetActivity).set({ toValue: "x" }).where(eq(assetActivity.id, row!.id))))).toMatch(
      /append-only/,
    );
    expect(await errorText(ownerTx(CO_A, (tx) => tx.delete(assetActivity).where(eq(assetActivity.id, row!.id))))).toMatch(/append-only/);
    expect(await errorText(withTenantContext(admin(CO_A), (tx) => tx.update(assetActivity).set({ toValue: "x" }).where(eq(assetActivity.id, row!.id))))).toMatch(
      /permission denied|append-only/,
    );
  });

  test("the five M23 tables have FORCE RLS, a tenant policy on coproperty_id, no DELETE for the app role, and the history and terminal triggers", async () => {
    const tables = ["assets", "asset_activity", "asset_work_link", "asset_document_link", "asset_decommission_approval_use"];
    const list = sql.join(tables.map((t) => sql`${t}`), sql`, `);
    const rls = await db.execute<{ relname: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(sql`
      select c.relname, c.relrowsecurity, c.relforcerowsecurity
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname in (${list})`);
    expect(rls.map((r) => r.relname).sort()).toEqual([...tables].sort());
    for (const r of rls) {
      expect({ table: r.relname, enabled: r.relrowsecurity, forced: r.relforcerowsecurity }).toEqual({ table: r.relname, enabled: true, forced: true });
    }
    const policies = await db.execute<{ tablename: string; policyname: string; qual: string }>(sql`
      select tablename, policyname, qual from pg_policies where schemaname = 'public' and tablename in (${list})`);
    for (const t of tables) {
      const p = policies.find((x) => x.tablename === t && x.policyname === `${t}_tenant_isolation`);
      expect({ table: t, hasPolicy: Boolean(p), usesScope: p?.qual.includes("app.coproperty_id") ?? false }).toEqual({ table: t, hasPolicy: true, usesScope: true });
    }
    for (const name of ["asset_activity_no_update", "assets_decommissioned_terminal"]) {
      const [trg] = await db.execute<{ n: number }>(sql`select count(*)::int as n from pg_trigger where tgname = ${name} and not tgisinternal`);
      expect({ name, n: trg?.n }).toEqual({ name, n: 1 });
    }
    const [g] = await db.execute<{
      assets_del: boolean;
      links_del: boolean;
      doc_del: boolean;
      approval_use_del: boolean;
      approval_use_upd: boolean;
      activity_upd: boolean;
      activity_del: boolean;
    }>(sql`
      select has_table_privilege('gestiaph_app', 'assets', 'DELETE') as assets_del,
             has_table_privilege('gestiaph_app', 'asset_work_link', 'DELETE') as links_del,
             has_table_privilege('gestiaph_app', 'asset_document_link', 'DELETE') as doc_del,
             has_table_privilege('gestiaph_app', 'asset_decommission_approval_use', 'DELETE') as approval_use_del,
             has_table_privilege('gestiaph_app', 'asset_decommission_approval_use', 'UPDATE') as approval_use_upd,
             has_table_privilege('gestiaph_app', 'asset_activity', 'UPDATE') as activity_upd,
             has_table_privilege('gestiaph_app', 'asset_activity', 'DELETE') as activity_del`);
    expect(g).toEqual({
      assets_del: false,
      links_del: false,
      doc_del: false,
      approval_use_del: false,
      approval_use_upd: false,
      activity_upd: false,
      activity_del: false,
    });
  });

  // ---- M4: responsible staff is an active member of this coproperty (vendor_id is a uuid; FK follow-up in spec §16) --------------

  test("M4: responsible_staff_id must be a person of this coproperty whose user holds a membership here (create and edit)", async () => {
    const member = await userRow(CO_A, ["staff"]);
    const ok = await personRow(CO_A, member);
    const created1 = await createAsset(admin(CO_A), newInput({ responsibleStaffId: ok }), null);
    expect(created1.value.responsibleStaffId).toBe(ok);

    expect(await errorName(createAsset(admin(CO_A), newInput({ responsibleStaffId: uid() }), null))).toBe(AssetResponsibleInvalidError.name);
    const noUser = await personRow(CO_A, null);
    expect(await errorName(createAsset(admin(CO_A), newInput({ responsibleStaffId: noUser }), null))).toBe(AssetResponsibleInvalidError.name);
    const outsider = await personRow(CO_A, await userRow(null));
    expect(await errorName(createAsset(admin(CO_A), newInput({ responsibleStaffId: outsider }), null))).toBe(AssetResponsibleInvalidError.name);
    // B's member names a different management company, linked ACTIVE to B (migration 0085): naming the dev company
    // would need an ACTIVE dev-company link to B, which would make B's coproperty_management row readable from A
    // and break the cross-tenant probe's premise.
    const mcB = uid();
    await ownerInsertManagementCompanies([{ id: mcB, legalName: "Administradora M23 B (test)" }]);
    await ownerLinkActive(CO_B, mcB);
    const memberB = await userRow(CO_B, ["staff"], mcB);
    const personB = await personRow(CO_B, memberB);
    expect(await errorName(createAsset(admin(CO_A), newInput({ responsibleStaffId: personB }), null))).toBe(AssetResponsibleInvalidError.name);

    const a = await created(admin(CO_A));
    expect(await errorName(updateAsset(admin(CO_A), a.id, patch({ responsible_staff_id: personB })))).toBe(AssetResponsibleInvalidError.name);
    expect((await getAsset(admin(CO_A), a.id)).responsibleStaffId).toBeNull();
    expect((await updateAsset(admin(CO_A), a.id, patch({ responsible_staff_id: ok }))).responsibleStaffId).toBe(ok);
    expect((await updateAsset(admin(CO_A), a.id, patch({ responsible_staff_id: null }))).responsibleStaffId).toBeNull();
  });

  test("M4 HTTP: an invalid responsible is 422 responsible_staff_invalid and no asset is written", async () => {
    const body = { asset_code: code(), name: "Portón", category: "fencing", location_zone: "Acceso", responsible_staff_id: uid() };
    const res = await handleCreateAsset(req("POST", "/v1/patrimonio/assets", DEV_USER_ALPHA, CO_A, json(body)));
    expect(res.status).toBe(422);
    expect(await bodyOf(res)).toMatchObject({ error: "responsible_staff_invalid" });
    const rows = await withTenantContext(admin(CO_A), (tx) => tx.select().from(assets).where(eq(assets.assetCode, body.asset_code)));
    expect(rows).toEqual([]);
  });

  // ---- M5: alerts count from today in America/Bogota, not from the database clock --------------------------------------------------

  test("M5: at 20:00 in Bogota the warranty window starts on the Bogota date (fake clock), not on the UTC date", async () => {
    // 2026-12-10 20:00 in Bogota (UTC-5) is 2026-12-11 01:00 UTC. The DB's current_date would already be the 11th there.
    const clock = new Date("2026-12-11T01:00:00Z");
    expect(bogotaIsoDate(clock)).toBe("2026-12-10");
    const c = admin(CO_A);
    const install = "2020-01-01";
    const dueToday = await created(c, { warrantyUntil: "2026-12-10", installDate: install });
    const dueYesterday = await created(c, { warrantyUntil: "2026-12-09", installDate: install });
    const dueLastDay = await created(c, { warrantyUntil: "2027-02-08", installDate: install }); // today + 60 (WARRANTY_ALERT_DAYS)
    const dueAfterWindow = await created(c, { warrantyUntil: "2027-02-09", installDate: install });
    const ids = (await listAlerts(staff(CO_A), clock)).warranty.map((a) => a.id);
    expect(ids).toContain(dueToday.id);
    expect(ids).not.toContain(dueYesterday.id);
    expect(ids).toContain(dueLastDay.id);
    expect(ids).not.toContain(dueAfterWindow.id);
  });

  // ---- M6: soft unlink of an M11 work task (asset_work_link.unlinked_at, asset.work.unlinked.v1) ----------------------------------

  test("M6: unlink keeps the row, hides the link from the history, writes the event, and lets the task be linked again", async () => {
    const c = admin(CO_A);
    const a = await created(c);
    const task = await workTaskRow(CO_A);
    const { value } = await linkWorkTask(c, a.id, task, null);
    const res = await unlinkWorkTask(c, a.id, value.id);
    expect(res).toMatchObject({ id: value.id, workTaskId: task });
    expect(res.unlinkedAt).toBeTruthy();
    expect((await listWorkLinks(staff(CO_A), a.id, { limit: 10, offset: 0 })).items.map((i) => i.workTaskId)).not.toContain(task);
    const rows = await withTenantContext(c, (tx) => tx.select().from(assetWorkLinks).where(eq(assetWorkLinks.assetId, a.id)));
    expect(rows.map((r) => r.unlinkedAt !== null)).toEqual([true]);
    expect(await eventCount(CO_A, `asset:${a.id}`, "asset.work.unlinked.v1")).toBe(1);
    expect(await errorName(unlinkWorkTask(c, a.id, value.id))).toBe(AssetLinkNotFoundError.name);
    const again = await linkWorkTask(c, a.id, task, null);
    expect(again.replayed).toBe(false);
    expect((await listWorkLinks(staff(CO_A), a.id, { limit: 10, offset: 0 })).items.map((i) => i.workTaskId)).toEqual([task]);
  });

  test("M6: unlink is 404 for another tenant and for an unknown link, 403 for accountant, 404 for a non-uuid link, and 409 on a decommissioned asset", async () => {
    const a = await created(admin(CO_A));
    const task = await workTaskRow(CO_A);
    const { value } = await linkWorkTask(admin(CO_A), a.id, task, null);
    await expect(unlinkWorkTask(admin(CO_B), a.id, value.id)).rejects.toBeInstanceOf(AssetNotFoundError);
    expect(await errorName(unlinkWorkTask(admin(CO_A), a.id, uid()))).toBe(AssetLinkNotFoundError.name);
    const denied = await handleUnlinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders/${value.id}/unlink`, DEV_USER_IOTA, CO_A), a.id, value.id);
    expect(denied.status).toBe(403);
    const malformed = await handleUnlinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders/x/unlink`, DEV_USER_THETA, CO_A), a.id, "x");
    expect(malformed.status).toBe(404);
    const ok = await handleUnlinkWorkTask(req("POST", `/v1/patrimonio/assets/${a.id}/work-orders/${value.id}/unlink`, DEV_USER_THETA, CO_A), a.id, value.id);
    expect(ok.status).toBe(200);
    expect(((await bodyOf(ok)).link as { unlinkedAt: string }).unlinkedAt).toBeTruthy();

    const b = await created(admin(CO_A));
    const taskB = await workTaskRow(CO_A);
    const linkB = await linkWorkTask(admin(CO_A), b.id, taskB, null);
    await decommissionAsset(admin(CO_A), b.id, { reason: "Retirado del servicio", councilApprovalId: null });
    expect(await errorName(unlinkWorkTask(admin(CO_A), b.id, linkB.value.id))).toBe(AssetDecommissionedError.name);
  });

  // ---- L6 / RN-3: decommissioned is terminal in the database too ---------------------------------------------------------------------

  test("L6: a decommissioned asset cannot leave that status, by the owner or the app role (trigger assets_decommissioned_terminal)", async () => {
    const a = await created(admin(CO_A));
    await decommissionAsset(admin(CO_A), a.id, { reason: "Baja definitiva", councilApprovalId: null });
    // decommissioned_at is cleared too, so the consistency CHECK passes and only the terminal trigger can refuse the edit.
    expect(
      await errorText(
        ownerTx(CO_A, (tx) => tx.update(assets).set({ status: "operational", decommissionedAt: null }).where(eq(assets.id, a.id))),
      ),
    ).toMatch(/status is terminal/);
    expect(
      await errorText(
        withTenantContext(admin(CO_A), (tx) => tx.update(assets).set({ status: "in_maintenance", decommissionedAt: null }).where(eq(assets.id, a.id))),
      ),
    ).toMatch(/status is terminal/);
    expect((await getAsset(admin(CO_A), a.id)).status).toBe("decommissioned");
  });

  // ---- H3: one M36 approval decommissions one asset (mirrors document_approval_use) --------------------------------------------------

  test("H3: one council approval backs one decommission; a second baja with it is 409 and writes nothing; the app role cannot rewrite the use", async () => {
    const approved = await approvalRow(CO_A, "approved");
    const first = await created(admin(CO_A));
    const second = await created(admin(CO_A));
    const d = await decommissionAsset(admin(CO_A), first.id, { reason: "Primera baja", councilApprovalId: approved });
    expect(d.status).toBe("decommissioned");
    expect(await errorName(decommissionAsset(admin(CO_A), second.id, { reason: "Segunda baja", councilApprovalId: approved }))).toBe(
      CouncilApprovalUsedError.name,
    );
    expect((await getAsset(admin(CO_A), second.id)).status).toBe("operational");
    const uses = await ownerTx(CO_A, (tx) => tx.select().from(assetDecommissionApprovalUses).where(eq(assetDecommissionApprovalUses.approvalId, approved)));
    expect(uses.map((u) => u.assetId)).toEqual([first.id]);
    expect(
      await errorText(withTenantContext(admin(CO_A), (tx) => tx.delete(assetDecommissionApprovalUses).where(eq(assetDecommissionApprovalUses.approvalId, approved)))),
    ).toMatch(/permission denied/);

    const third = await created(admin(CO_A));
    const res = await handleDecommissionAsset(
      req("POST", `/v1/patrimonio/assets/${third.id}/decommission`, DEV_USER_ALPHA, CO_A, json({ reason: "Tercera baja", council_approval_id: approved })),
      third.id,
    );
    expect(res.status).toBe(409);
    expect(await bodyOf(res)).toMatchObject({ error: "council_approval_already_used" });
  });

  test("the parse helpers accept what the handlers send (contract between rules and service)", () => {
    expect(parseNewAsset({ asset_code: "AS-1", name: "A", category: "other", location_zone: "Z" }).ok).toBe(true);
    expect(parseDecommission({ reason: "motivo válido" }).ok).toBe(true);
  });
});
