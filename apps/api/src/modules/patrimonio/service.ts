// M23 service (docs/specs/modulos/M23-patrimonio.md §4-§7). Every function runs in withTenantContext, so it joins the
// request transaction (one commit or rollback per request) and RLS limits every row to the active coproperty. Events go to
// the event store in the same transaction (ADR-024), like M16. Authorization is decided by the handlers before a row is
// read; the service only shapes what a caller may see (the value block) and enforces the state machine and the links.
import { createHash } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import {
  approval,
  assetActivity,
  assetDecommissionApprovalUses,
  assetDocumentLinks,
  assetWorkLinks,
  assets,
  coproperties,
  documentAssets,
  jurisdictionRules,
  memberships,
  persons,
  workTask,
} from "../../db/schema.ts";
import type { AssetStatus, AssetCategory, AssetChangeType } from "../../db/schema.ts";
import { appendEvents, currentStreamVersion } from "../../events/event-store.ts";
import { lockCoproperty } from "../../tenant/coproperty-lock.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
  ASSET_STATUSES,
  bogotaIsoDate,
  canDecommission,
  can,
  csvCell,
  datesInOrder,
  EXPORT_COLUMNS_BASE,
  EXPORT_COLUMNS_VALUE,
  isAssignable,
  nextAssetStatus,
  RECURRING_MAINTENANCE_COUNT,
  RECURRING_MAINTENANCE_WINDOW_MONTHS,
  VALUE_LABEL,
  WARRANTY_ALERT_DAYS,
  type Decommission,
  type NewAsset,
  type ParsedPatch,
} from "./rules.ts";

// ---- errors (handlers map them to the error catalog) -----------------------------------------------------------------------

export class AssetNotFoundError extends Error {}
export class AssetCodeDuplicatedError extends Error {}
export class AssetInvalidTransitionError extends Error {}
export class AssetDecommissionedError extends Error {}
export class AssetDateOrderError extends Error {}
export class CouncilApprovalInvalidError extends Error {}
export class WorkTaskNotFoundError extends Error {}
export class WorkTaskLinkedError extends Error {}
export class AssetDocumentNotFoundError extends Error {}
export class AssetDocumentLinkedError extends Error {}
export class AssetLinkNotFoundError extends Error {}
export class JurisdictionRuleMissingError extends Error {}
export class IdempotencyConflictError extends Error {}
/** M4: the responsible staff member must be a person of this coproperty whose user holds a membership here. */
export class AssetResponsibleInvalidError extends Error {}
/** H3: one M36 approval backs at most one decommission (RN-7 pattern of M16). */
export class CouncilApprovalUsedError extends Error {}

// ---- country package (M23 §8, RN-6) ----------------------------------------------------------------------------------------------

/** Countries with an asset package in code. CO is the only one in this phase (§8.1). */
const SUPPORTED_COUNTRY_PACKAGES: readonly string[] = ["CO"];

/**
 * Reads the `asset.package` rule of the country (global jurisdiction_rule table). The currency of value fields comes from
 * this row, never from code (RN-6). No default country: a missing row is 422 JURISDICTION_RULE_MISSING.
 */
async function countryPackage(tx: DbTx, countryCode: string): Promise<{ currency: string }> {
  if (!SUPPORTED_COUNTRY_PACKAGES.includes(countryCode)) throw new JurisdictionRuleMissingError(countryCode);
  const [rule] = await tx
    .select({ ruleValue: jurisdictionRules.ruleValue })
    .from(jurisdictionRules)
    .where(
      and(
        eq(jurisdictionRules.countryCode, countryCode),
        eq(jurisdictionRules.ruleKey, "asset.package"),
        sql`${jurisdictionRules.validFrom} <= current_date`,
      ),
    )
    .limit(1);
  const currency = (rule?.ruleValue as { currency?: unknown } | undefined)?.currency;
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) throw new JurisdictionRuleMissingError(countryCode);
  return { currency };
}

async function copropertyCountry(tx: DbTx, ctx: TenantContext): Promise<string> {
  const [row] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, ctx.copropertyId))
    .limit(1);
  if (!row) throw new AssetNotFoundError("coproperty");
  return row.countryCode;
}

/**
 * M4: `responsible_staff_id` names a person of this coproperty (M1 `person`) whose Better Auth user holds a membership in
 * the same coproperty. A person with no linked user, or a person of another coproperty, is refused. Memberships carry no
 * status flag in this schema, so a membership row is what "active" means here. Null clears the field and needs no check.
 */
async function assertActiveResponsible(tx: DbTx, ctx: TenantContext, staffId: string | null): Promise<void> {
  if (staffId === null) return;
  // A person being anonymized (M1-8) must not become responsible between that check and this write.
  await lockCoproperty(tx, ctx.copropertyId, "writer");
  const [row] = await tx
    .select({ id: persons.id })
    .from(persons)
    .innerJoin(
      memberships,
      and(eq(memberships.userId, persons.userId), eq(memberships.copropertyId, persons.copropertyId)),
    )
    .where(and(eq(persons.id, staffId), eq(persons.copropertyId, ctx.copropertyId)))
    .limit(1);
  if (!row) throw new AssetResponsibleInvalidError(staffId);
}

// ---- views ------------------------------------------------------------------------------------------------------------------------

export type AssetValueView = {
  label: typeof VALUE_LABEL;
  valueRefMinor: number | null;
  acquisitionValueMinor: number | null;
  usefulLifeMonths: number | null;
  currencyCode: string | null;
};

export type AssetView = {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  locationZone: string;
  installDate: string | null;
  warrantyUntil: string | null;
  status: AssetStatus;
  responsibleStaffId: string | null;
  vendorId: string | null;
  statusChangedAt: string;
  decommissionedAt: string | null;
  decommissionReason: string | null;
  decommissionCouncilApprovalId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Present only for callers with the `value` capability (RN-2, T-5). Never a depreciation field (RN-5, T-3). */
  value?: AssetValueView;
};

type AssetRow = typeof assets.$inferSelect;

function assetView(row: AssetRow, withValue: boolean): AssetView {
  const view: AssetView = {
    id: row.id,
    assetCode: row.assetCode,
    name: row.name,
    category: row.category as AssetCategory,
    locationZone: row.locationZone,
    installDate: row.installDate,
    warrantyUntil: row.warrantyUntil,
    status: row.status as AssetStatus,
    responsibleStaffId: row.responsibleStaffId,
    vendorId: row.vendorId,
    statusChangedAt: row.statusChangedAt.toISOString(),
    decommissionedAt: row.decommissionedAt?.toISOString() ?? null,
    decommissionReason: row.decommissionReason,
    decommissionCouncilApprovalId: row.decommissionCouncilApprovalId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
  if (withValue) {
    view.value = {
      label: VALUE_LABEL,
      valueRefMinor: row.valueRefMinor,
      acquisitionValueMinor: row.acquisitionValueMinor,
      usefulLifeMonths: row.usefulLifeMonths,
      currencyCode: row.currencyCode,
    };
  }
  return view;
}

export type AssetSummaryView = {
  id: string;
  assetCode: string;
  name: string;
  status: AssetStatus;
  warrantyUntil: string | null;
  statusChangedAt: string;
};

function summaryView(row: AssetRow): AssetSummaryView {
  return {
    id: row.id,
    assetCode: row.assetCode,
    name: row.name,
    status: row.status as AssetStatus,
    warrantyUntil: row.warrantyUntil,
    statusChangedAt: row.statusChangedAt.toISOString(),
  };
}

export type ActivityView = {
  id: string;
  changeType: AssetChangeType;
  fieldName: string | null;
  fromValue: string | null;
  toValue: string | null;
  actorUserId: string;
  createdAt: string;
};

export type WorkLinkView = {
  id: string;
  workTaskId: string;
  title: string;
  status: string;
  priority: string;
  dueAt: string | null;
  linkedAt: string;
};

export type DocumentLinkView = { id: string; documentAssetId: string; linkedAt: string };

// ---- helpers ------------------------------------------------------------------------------------------------------------------------

/** Loads one asset of the active coproperty or throws. A row of another tenant is invisible, so it reads as missing (404). */
async function loadAsset(tx: DbTx, ctx: TenantContext, id: string, forUpdate = false): Promise<AssetRow> {
  const q = tx
    .select()
    .from(assets)
    .where(and(eq(assets.id, id), eq(assets.copropertyId, ctx.copropertyId)))
    .limit(1);
  const [row] = forUpdate ? await q.for("update") : await q;
  if (!row) throw new AssetNotFoundError(id);
  return row;
}

function fingerprint(...parts: string[]): string {
  return createHash("sha256").update(parts.join("\n")).digest("hex");
}

async function record(
  tx: DbTx,
  ctx: TenantContext,
  countryCode: string,
  assetId: string,
  changeType: AssetChangeType,
  fieldName: string | null,
  fromValue: string | null,
  toValue: string | null,
): Promise<void> {
  await tx.insert(assetActivity).values({
    copropertyId: ctx.copropertyId,
    countryCode,
    assetId,
    actorUserId: ctx.userId,
    changeType,
    fieldName,
    fromValue,
    toValue,
  });
}

/** Appends one event to the asset stream in the request transaction. The stream version is read in the same tx. */
async function emit(
  tx: DbTx,
  ctx: TenantContext,
  countryCode: string,
  streamId: string,
  type:
    | "asset.record.created.v1"
    | "asset.status.changed.v1"
    | "asset.work.linked.v1"
    | "asset.work.unlinked.v1"
    | "asset.document.linked.v1"
    | "asset.document.unlinked.v1"
    | "asset.inventory.exported.v1",
  payload: Record<string, unknown>,
): Promise<void> {
  await appendEvents(tx, {
    copropertyId: ctx.copropertyId,
    countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, ctx.copropertyId, streamId),
    events: [
      {
        type,
        actorUserId: ctx.userId,
        payload: { coproperty_id: ctx.copropertyId, country_code: countryCode, actor_user_id: ctx.userId, ...payload },
      },
    ],
  });
}

export type WriteResult<T> = { value: T; replayed: boolean };

// ---- queries ----------------------------------------------------------------------------------------------------------------------------

export async function listAssets(
  ctx: TenantContext,
  opts: { category?: AssetCategory; status?: AssetStatus; limit: number; offset: number },
): Promise<{ items: AssetView[]; total: number }> {
  return withTenantContext(ctx, async (tx) => {
    const where = and(
      eq(assets.copropertyId, ctx.copropertyId),
      opts.category ? eq(assets.category, opts.category) : undefined,
      opts.status ? eq(assets.status, opts.status) : undefined,
    );
    const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(assets).where(where);
    const rows = await tx
      .select()
      .from(assets)
      .where(where)
      .orderBy(asc(assets.assetCode), asc(assets.id))
      .limit(opts.limit)
      .offset(opts.offset);
    const withValue = can(ctx.roles, "value");
    return { items: rows.map((r) => assetView(r, withValue)), total: n };
  });
}

export async function getAsset(ctx: TenantContext, id: string): Promise<AssetView> {
  return withTenantContext(ctx, async (tx) => assetView(await loadAsset(tx, ctx, id), can(ctx.roles, "value")));
}

/** Append-only history (spec §5.2). Value rows are hidden from callers without the value capability. */
export async function listActivity(ctx: TenantContext, id: string, opts: { limit: number; offset: number }): Promise<{ items: ActivityView[]; total: number }> {
  return withTenantContext(ctx, async (tx) => {
    await loadAsset(tx, ctx, id);
    const withValue = can(ctx.roles, "value");
    const where = and(
      eq(assetActivity.copropertyId, ctx.copropertyId),
      eq(assetActivity.assetId, id),
      withValue ? undefined : sql`${assetActivity.changeType} <> 'value'`,
    );
    const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(assetActivity).where(where);
    const rows = await tx
      .select()
      .from(assetActivity)
      .where(where)
      .orderBy(desc(assetActivity.createdAt), desc(assetActivity.id))
      .limit(opts.limit)
      .offset(opts.offset);
    return {
      items: rows.map((r) => ({
        id: r.id,
        changeType: r.changeType as AssetChangeType,
        fieldName: r.fieldName,
        fromValue: r.fromValue,
        toValue: r.toValue,
        actorUserId: r.actorUserId,
        createdAt: r.createdAt.toISOString(),
      })),
      total: n,
    };
  });
}

/** Service history (US-3): the M11 work tasks linked to the asset, read from the task row. */
export async function listWorkLinks(ctx: TenantContext, id: string, opts: { limit: number; offset: number }): Promise<{ items: WorkLinkView[]; total: number }> {
  return withTenantContext(ctx, async (tx) => {
    await loadAsset(tx, ctx, id);
    const where = and(eq(assetWorkLinks.copropertyId, ctx.copropertyId), eq(assetWorkLinks.assetId, id), isNull(assetWorkLinks.unlinkedAt));
    const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(assetWorkLinks).where(where);
    const rows = await tx
      .select({ link: assetWorkLinks, task: workTask })
      .from(assetWorkLinks)
      .innerJoin(workTask, and(eq(workTask.copropertyId, assetWorkLinks.copropertyId), eq(workTask.id, assetWorkLinks.workTaskId)))
      .where(where)
      .orderBy(desc(assetWorkLinks.createdAt), desc(assetWorkLinks.id))
      .limit(opts.limit)
      .offset(opts.offset);
    return {
      items: rows.map((r) => ({
        id: r.link.id,
        workTaskId: r.link.workTaskId,
        title: r.task.title,
        status: r.task.status,
        priority: r.task.priority,
        dueAt: r.task.dueAt?.toISOString() ?? null,
        linkedAt: r.link.createdAt.toISOString(),
      })),
      total: n,
    };
  });
}

export async function listDocumentLinks(ctx: TenantContext, id: string): Promise<{ items: DocumentLinkView[]; total: number }> {
  return withTenantContext(ctx, async (tx) => {
    await loadAsset(tx, ctx, id);
    const rows = await tx
      .select()
      .from(assetDocumentLinks)
      .where(and(eq(assetDocumentLinks.copropertyId, ctx.copropertyId), eq(assetDocumentLinks.assetId, id), isNull(assetDocumentLinks.unlinkedAt)))
      .orderBy(asc(assetDocumentLinks.linkedAt), asc(assetDocumentLinks.id));
    // Only the M16 id leaves M23: title, bytes and access stay in M16 (RN-4 of M23, no storage here).
    return {
      items: rows.map((r) => ({ id: r.id, documentAssetId: r.documentAssetId, linkedAt: r.linkedAt.toISOString() })),
      total: rows.length,
    };
  });
}

export type AlertsView = {
  warranty: AssetSummaryView[];
  recurringMaintenance: AssetSummaryView[];
  outOfService: AssetSummaryView[];
};

/**
 * Alerts (spec §3 screen 3, D-10): warranty ending within the window, recurring maintenance, and out-of-service count.
 * The window is counted from today in America/Bogota (M5), passed in as a date: the DB clock (current_date) is not used,
 * because at 20:00 Bogota the UTC date is already the next day and would move the window by one day.
 */
export async function listAlerts(ctx: TenantContext, now: Date = new Date()): Promise<AlertsView> {
  return withTenantContext(ctx, async (tx) => {
    const base = eq(assets.copropertyId, ctx.copropertyId);
    const today = bogotaIsoDate(now);
    const warranty = await tx
      .select()
      .from(assets)
      .where(
        and(
          base,
          sql`${assets.status} <> 'decommissioned'`,
          sql`${assets.warrantyUntil} >= ${today}::date`,
          sql`${assets.warrantyUntil} <= ${today}::date + make_interval(days => ${WARRANTY_ALERT_DAYS})`,
        ),
      )
      .orderBy(asc(assets.warrantyUntil), asc(assets.id));
    const recurring = await tx
      .select()
      .from(assets)
      .where(
        and(
          base,
          eq(assets.status, "in_maintenance"),
          sql`(select count(*)::int from ${assetActivity} x where x.asset_id = ${assets.id} and x.coproperty_id = ${assets.copropertyId} and x.change_type = 'status' and x.to_value = 'in_maintenance' and x.created_at >= now() - make_interval(months => ${RECURRING_MAINTENANCE_WINDOW_MONTHS})) >= ${RECURRING_MAINTENANCE_COUNT}`,
        ),
      )
      .orderBy(asc(assets.assetCode));
    const outOfService = await tx
      .select()
      .from(assets)
      .where(and(base, eq(assets.status, "out_of_service")))
      .orderBy(asc(assets.statusChangedAt), asc(assets.id));
    return {
      warranty: warranty.map(summaryView),
      recurringMaintenance: recurring.map(summaryView),
      outOfService: outOfService.map(summaryView),
    };
  });
}

export type SummaryReport = {
  generatedAt: string;
  byStatus: Record<AssetStatus, number>;
  byCategory: Record<string, number>;
  outOfServiceCount: number;
  valueReferential: { currencyCode: string; assetCount: number; totalValueRefMinor: number; label: typeof VALUE_LABEL }[];
};

/**
 * Council report (M23-4, D-4): counts by status and category, and referential value totals per currency.
 * `totalValueRefMinor` is in centavos of COP (pesos x 100); the web formats it for display.
 */
export async function summaryReport(ctx: TenantContext): Promise<SummaryReport> {
  return withTenantContext(ctx, async (tx) => {
    const statusRows = await tx
      .select({ status: assets.status, n: sql<number>`count(*)::int` })
      .from(assets)
      .where(eq(assets.copropertyId, ctx.copropertyId))
      .groupBy(assets.status);
    const byStatus = Object.fromEntries(ASSET_STATUSES.map((s) => [s, 0])) as Record<AssetStatus, number>;
    for (const r of statusRows) byStatus[r.status as AssetStatus] = r.n;

    const categoryRows = await tx
      .select({ category: assets.category, n: sql<number>`count(*)::int` })
      .from(assets)
      .where(and(eq(assets.copropertyId, ctx.copropertyId), sql`${assets.status} <> 'decommissioned'`))
      .groupBy(assets.category);
    const byCategory: Record<string, number> = {};
    for (const r of categoryRows) byCategory[r.category] = r.n;

    const valueRows = await tx
      .select({
        currencyCode: assets.currencyCode,
        assetCount: sql<number>`count(*)::int`,
        total: sql<string>`coalesce(sum(${assets.valueRefMinor}), 0)::text`,
      })
      .from(assets)
      .where(
        and(eq(assets.copropertyId, ctx.copropertyId), sql`${assets.status} <> 'decommissioned'`, sql`${assets.valueRefMinor} is not null`),
      )
      .groupBy(assets.currencyCode)
      .orderBy(asc(assets.currencyCode));

    return {
      generatedAt: new Date().toISOString(),
      byStatus,
      byCategory,
      outOfServiceCount: byStatus.out_of_service,
      valueReferential: valueRows.map((r) => ({
        currencyCode: r.currencyCode ?? "",
        assetCount: r.assetCount,
        totalValueRefMinor: Number(r.total),
        label: VALUE_LABEL,
      })),
    };
  });
}

/**
 * CSV of the inventory (M23-7, anexo para asamblea). Value columns only for the value capability. Writes an audit event.
 * The `*_minor` columns are raw centavos of COP (pesos x 100), exactly as stored; the header keeps the `_minor` name.
 */
export async function exportInventory(ctx: TenantContext): Promise<{ csv: string; count: number; includesValue: boolean }> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx);
    const rows = await tx
      .select()
      .from(assets)
      .where(eq(assets.copropertyId, ctx.copropertyId))
      .orderBy(asc(assets.assetCode), asc(assets.id));
    const withValue = can(ctx.roles, "value");
    const header = [...EXPORT_COLUMNS_BASE, ...(withValue ? EXPORT_COLUMNS_VALUE : [])];
    const lines = [header.join(",")];
    for (const r of rows) {
      const base = [
        r.assetCode,
        r.name,
        r.category,
        r.locationZone,
        r.status,
        r.installDate,
        r.warrantyUntil,
        r.responsibleStaffId,
        r.vendorId,
        r.decommissionedAt?.toISOString() ?? null,
      ];
      const value = withValue
        ? [VALUE_LABEL, r.valueRefMinor, r.acquisitionValueMinor, r.usefulLifeMonths, r.currencyCode]
        : [];
      lines.push([...base, ...value].map((c) => csvCell(c as string | number | null)).join(","));
    }
    await emit(tx, ctx, countryCode, `asset_inventory:${ctx.copropertyId}`, "asset.inventory.exported.v1", {
      count: rows.length,
      includes_value: withValue,
    });
    return { csv: `${lines.join("\n")}\n`, count: rows.length, includesValue: withValue };
  });
}

// ---- writes: creation and edits -----------------------------------------------------------------------------------------------

export async function createAsset(ctx: TenantContext, input: NewAsset, idempotencyKey: string | null): Promise<WriteResult<AssetView>> {
  return withTenantContext(ctx, async (tx) => {
    const countryCode = await copropertyCountry(tx, ctx);
    const pkg = await countryPackage(tx, countryCode);
    const hash = fingerprint("asset", JSON.stringify(input));

    if (idempotencyKey) {
      const [prior] = await tx
        .select()
        .from(assets)
        .where(and(eq(assets.copropertyId, ctx.copropertyId), eq(assets.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (prior) {
        if (prior.requestHash !== hash) throw new IdempotencyConflictError();
        return { value: assetView(prior, can(ctx.roles, "value")), replayed: true };
      }
    }

    const [dup] = await tx
      .select({ id: assets.id })
      .from(assets)
      .where(and(eq(assets.copropertyId, ctx.copropertyId), eq(assets.assetCode, input.assetCode)))
      .limit(1);
    if (dup) throw new AssetCodeDuplicatedError(input.assetCode);
    await assertActiveResponsible(tx, ctx, input.responsibleStaffId);

    const hasValue = input.valueRefMinor !== null || input.acquisitionValueMinor !== null;
    const id = crypto.randomUUID();
    // onConflictDoNothing: a concurrent request with the same key or code must not abort this transaction (M16 pattern).
    const [row] = await tx
      .insert(assets)
      .values({
        id,
        copropertyId: ctx.copropertyId,
        countryCode,
        assetCode: input.assetCode,
        name: input.name,
        category: input.category,
        locationZone: input.locationZone,
        installDate: input.installDate,
        warrantyUntil: input.warrantyUntil,
        acquisitionValueMinor: input.acquisitionValueMinor,
        usefulLifeMonths: input.usefulLifeMonths,
        valueRefMinor: input.valueRefMinor,
        currencyCode: hasValue ? pkg.currency : null,
        status: "operational",
        responsibleStaffId: input.responsibleStaffId,
        vendorId: input.vendorId,
        createdBy: ctx.userId,
        idempotencyKey,
        requestHash: idempotencyKey ? hash : null,
      })
      .onConflictDoNothing()
      .returning();
    if (!row) {
      if (idempotencyKey) {
        const [prior] = await tx
          .select()
          .from(assets)
          .where(and(eq(assets.copropertyId, ctx.copropertyId), eq(assets.idempotencyKey, idempotencyKey)))
          .limit(1);
        if (prior && prior.requestHash === hash) return { value: assetView(prior, can(ctx.roles, "value")), replayed: true };
        if (prior) throw new IdempotencyConflictError();
      }
      throw new AssetCodeDuplicatedError(input.assetCode);
    }
    await record(tx, ctx, countryCode, id, "create", null, null, "operational");
    await emit(tx, ctx, countryCode, `asset:${id}`, "asset.record.created.v1", {
      asset_id: id,
      asset_code: input.assetCode,
      category: input.category,
      status: "operational",
    });
    return { value: assetView(row, can(ctx.roles, "value")), replayed: false };
  });
}

/**
 * Edits an asset. Each changed field writes one asset_activity row. A status change follows the state machine (RN-3) and
 * emits asset.status.changed.v1. A decommissioned asset takes no edit (409). Unchanged fields are no-ops.
 */
export async function updateAsset(ctx: TenantContext, id: string, parsed: ParsedPatch): Promise<AssetView> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    if (row.status === "decommissioned") throw new AssetDecommissionedError(id);
    const p = parsed.patch;
    const countryCode = row.countryCode;

    const set: Partial<typeof assets.$inferInsert> = {};
    const changes: { changeType: AssetChangeType; fieldName: string; from: string | null; to: string | null }[] = [];
    const track = (changeType: AssetChangeType, fieldName: string, from: unknown, to: unknown) => {
      const a = from === null || from === undefined ? null : String(from);
      const b = to === null || to === undefined ? null : String(to);
      if (a !== b) changes.push({ changeType, fieldName, from: a, to: b });
    };

    if (p.name !== undefined && p.name !== row.name) {
      set.name = p.name;
      track("record", "name", row.name, p.name);
    }
    if (p.category !== undefined && p.category !== row.category) {
      set.category = p.category;
      track("record", "category", row.category, p.category);
    }
    if (p.locationZone !== undefined && p.locationZone !== row.locationZone) {
      set.locationZone = p.locationZone;
      track("location", "location_zone", row.locationZone, p.locationZone);
    }
    if (p.installDate !== undefined && p.installDate !== row.installDate) {
      set.installDate = p.installDate;
      track("record", "install_date", row.installDate, p.installDate);
    }
    if (p.warrantyUntil !== undefined && p.warrantyUntil !== row.warrantyUntil) {
      set.warrantyUntil = p.warrantyUntil;
      track("record", "warranty_until", row.warrantyUntil, p.warrantyUntil);
    }
    if (p.responsibleStaffId !== undefined && p.responsibleStaffId !== row.responsibleStaffId) {
      await assertActiveResponsible(tx, ctx, p.responsibleStaffId);
      set.responsibleStaffId = p.responsibleStaffId;
      track("responsible", "responsible_staff_id", row.responsibleStaffId, p.responsibleStaffId);
    }
    if (p.vendorId !== undefined && p.vendorId !== row.vendorId) {
      set.vendorId = p.vendorId;
      track("record", "vendor_id", row.vendorId, p.vendorId);
    }
    if (p.valueRefMinor !== undefined && p.valueRefMinor !== row.valueRefMinor) {
      set.valueRefMinor = p.valueRefMinor;
      track("value", "value_ref_minor", row.valueRefMinor, p.valueRefMinor);
    }
    if (p.acquisitionValueMinor !== undefined && p.acquisitionValueMinor !== row.acquisitionValueMinor) {
      set.acquisitionValueMinor = p.acquisitionValueMinor;
      track("value", "acquisition_value_minor", row.acquisitionValueMinor, p.acquisitionValueMinor);
    }
    if (p.usefulLifeMonths !== undefined && p.usefulLifeMonths !== row.usefulLifeMonths) {
      set.usefulLifeMonths = p.usefulLifeMonths;
      track("value", "useful_life_months", row.usefulLifeMonths, p.usefulLifeMonths);
    }

    // The dates are checked against the merged row, so a single date change cannot break the order (RN-6 of the spec table).
    const install = set.installDate !== undefined ? set.installDate : row.installDate;
    const warranty = set.warrantyUntil !== undefined ? set.warrantyUntil : row.warrantyUntil;
    if (!datesInOrder(install, warranty)) throw new AssetDateOrderError("warranty_until");

    // Value fields carry the package currency; a record with no value has no currency (DB check assets_value_currency_check).
    if (changes.some((c) => c.changeType === "value")) {
      const valueRef = set.valueRefMinor !== undefined ? set.valueRefMinor : row.valueRefMinor;
      const acquisition = set.acquisitionValueMinor !== undefined ? set.acquisitionValueMinor : row.acquisitionValueMinor;
      if (valueRef === null && acquisition === null) {
        set.currencyCode = null;
      } else {
        set.currencyCode = (await countryPackage(tx, countryCode)).currency;
      }
    }

    let statusFrom: AssetStatus | null = null;
    if (p.status !== undefined && p.status !== row.status) {
      const next = nextAssetStatus(row.status as AssetStatus, p.status);
      if (!next) throw new AssetInvalidTransitionError(`${row.status} -> ${p.status}`);
      statusFrom = row.status as AssetStatus;
      set.status = next;
      set.statusChangedAt = new Date();
      track("status", "status", row.status, next);
    }

    if (changes.length === 0) return assetView(row, can(ctx.roles, "value"));

    set.updatedAt = new Date();
    const [updated] = await tx.update(assets).set(set).where(and(eq(assets.id, id), eq(assets.copropertyId, ctx.copropertyId))).returning();
    for (const c of changes) await record(tx, ctx, countryCode, id, c.changeType, c.fieldName, c.from, c.to);
    if (statusFrom !== null && set.status) {
      await emit(tx, ctx, countryCode, `asset:${id}`, "asset.status.changed.v1", {
        asset_id: id,
        from_status: statusFrom,
        to_status: set.status,
      });
    }
    return assetView(updated!, can(ctx.roles, "value"));
  });
}

/**
 * Baja (D-3): admin_ph decides; the council confirmation is optional and, when given, must be an approved M36 approval of this
 * coproperty and is stored as evidence. Terminal: the asset leaves the candidate lists for new work (RN-3).
 */
export async function decommissionAsset(ctx: TenantContext, id: string, input: Decommission): Promise<AssetView> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    if (!canDecommission(row.status as AssetStatus)) throw new AssetDecommissionedError(id);
    if (input.councilApprovalId !== null) {
      const [a] = await tx
        .select({ status: approval.status, moduleRef: approval.moduleRef })
        .from(approval)
        .where(and(eq(approval.copropertyId, ctx.copropertyId), eq(approval.id, input.councilApprovalId)))
        .limit(1);
      if (!a || a.moduleRef !== "M36" || a.status !== "approved") throw new CouncilApprovalInvalidError(input.councilApprovalId);
      // H3: the approval is consumed by this asset. Unique per coproperty, so a second baja with it fails (rolls back the tx).
      const [use] = await tx
        .insert(assetDecommissionApprovalUses)
        .values({ copropertyId: ctx.copropertyId, approvalId: input.councilApprovalId, assetId: id })
        .onConflictDoNothing()
        .returning({ id: assetDecommissionApprovalUses.id });
      if (!use) throw new CouncilApprovalUsedError(input.councilApprovalId);
    }
    const now = new Date();
    const [updated] = await tx
      .update(assets)
      .set({
        status: "decommissioned",
        statusChangedAt: now,
        decommissionedAt: now,
        decommissionReason: input.reason,
        decommissionCouncilApprovalId: input.councilApprovalId,
        updatedAt: now,
      })
      .where(and(eq(assets.id, id), eq(assets.copropertyId, ctx.copropertyId)))
      .returning();
    await record(tx, ctx, row.countryCode, id, "decommission", "status", row.status, "decommissioned");
    await emit(tx, ctx, row.countryCode, `asset:${id}`, "asset.status.changed.v1", {
      asset_id: id,
      from_status: row.status,
      to_status: "decommissioned",
    });
    return assetView(updated!, can(ctx.roles, "value"));
  });
}

// ---- writes: links to M11 work tasks and M16 documents (by id only) --------------------------------------------------------

export async function linkWorkTask(
  ctx: TenantContext,
  id: string,
  workTaskId: string,
  idempotencyKey: string | null,
): Promise<WriteResult<WorkLinkView>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    const hash = fingerprint("work-link", id, workTaskId);
    const countryCode = row.countryCode;

    const linkView = async (linkId: string, linkedAt: Date): Promise<WorkLinkView> => {
      const [task] = await tx
        .select()
        .from(workTask)
        .where(and(eq(workTask.copropertyId, ctx.copropertyId), eq(workTask.id, workTaskId)))
        .limit(1);
      return {
        id: linkId,
        workTaskId,
        title: task?.title ?? "",
        status: task?.status ?? "",
        priority: task?.priority ?? "",
        dueAt: task?.dueAt?.toISOString() ?? null,
        linkedAt: linkedAt.toISOString(),
      };
    };

    if (idempotencyKey) {
      const [prior] = await tx
        .select()
        .from(assetWorkLinks)
        .where(and(eq(assetWorkLinks.copropertyId, ctx.copropertyId), eq(assetWorkLinks.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (prior) {
        if (prior.requestHash !== hash) throw new IdempotencyConflictError();
        return { value: await linkView(prior.id, prior.createdAt), replayed: true };
      }
    }

    if (!isAssignable(row.status as AssetStatus)) throw new AssetDecommissionedError(id);
    const [task] = await tx
      .select({ id: workTask.id })
      .from(workTask)
      .where(and(eq(workTask.copropertyId, ctx.copropertyId), eq(workTask.id, workTaskId)))
      .limit(1);
    if (!task) throw new WorkTaskNotFoundError(workTaskId);
    const [taken] = await tx
      .select({ id: assetWorkLinks.id })
      .from(assetWorkLinks)
      .where(and(eq(assetWorkLinks.copropertyId, ctx.copropertyId), eq(assetWorkLinks.workTaskId, workTaskId), isNull(assetWorkLinks.unlinkedAt)))
      .limit(1);
    if (taken) throw new WorkTaskLinkedError(workTaskId);

    const [link] = await tx
      .insert(assetWorkLinks)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode,
        assetId: id,
        workTaskId,
        linkedBy: ctx.userId,
        idempotencyKey,
        requestHash: idempotencyKey ? hash : null,
      })
      .onConflictDoNothing()
      .returning();
    if (!link) throw new WorkTaskLinkedError(workTaskId);
    await emit(tx, ctx, countryCode, `asset:${id}`, "asset.work.linked.v1", { asset_id: id, work_task_id: workTaskId });
    return { value: await linkView(link.id, link.createdAt), replayed: false };
  });
}

/**
 * M6: soft unlink of an M11 work task from an asset. The row keeps `unlinked_at` for the history, the task itself is not
 * touched, and the task may be linked again afterwards. A decommissioned asset takes no changes (RN-3), so it is refused.
 */
export async function unlinkWorkTask(
  ctx: TenantContext,
  id: string,
  linkId: string,
): Promise<{ id: string; workTaskId: string; unlinkedAt: string }> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    if (!isAssignable(row.status as AssetStatus)) throw new AssetDecommissionedError(id);
    const [updated] = await tx
      .update(assetWorkLinks)
      .set({ unlinkedAt: new Date() })
      .where(
        and(
          eq(assetWorkLinks.copropertyId, ctx.copropertyId),
          eq(assetWorkLinks.assetId, id),
          eq(assetWorkLinks.id, linkId),
          isNull(assetWorkLinks.unlinkedAt),
        ),
      )
      .returning({ id: assetWorkLinks.id, workTaskId: assetWorkLinks.workTaskId, unlinkedAt: assetWorkLinks.unlinkedAt });
    if (!updated) throw new AssetLinkNotFoundError(linkId);
    await emit(tx, ctx, row.countryCode, `asset:${id}`, "asset.work.unlinked.v1", {
      asset_id: id,
      link_id: linkId,
      work_task_id: updated.workTaskId,
    });
    return { id: updated.id, workTaskId: updated.workTaskId, unlinkedAt: updated.unlinkedAt!.toISOString() };
  });
}

export async function linkDocumentAsset(
  ctx: TenantContext,
  id: string,
  documentAssetId: string,
  idempotencyKey: string | null,
): Promise<WriteResult<DocumentLinkView>> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    const hash = fingerprint("document-link", id, documentAssetId);
    const countryCode = row.countryCode;

    if (idempotencyKey) {
      const [prior] = await tx
        .select()
        .from(assetDocumentLinks)
        .where(and(eq(assetDocumentLinks.copropertyId, ctx.copropertyId), eq(assetDocumentLinks.idempotencyKey, idempotencyKey)))
        .limit(1);
      if (prior) {
        if (prior.requestHash !== hash) throw new IdempotencyConflictError();
        return { value: { id: prior.id, documentAssetId: prior.documentAssetId, linkedAt: prior.linkedAt.toISOString() }, replayed: true };
      }
    }

    // The M16 document must exist in this coproperty and not be soft-deleted. Only its id is stored here (spec §5).
    const [doc] = await tx
      .select({ id: documentAssets.id })
      .from(documentAssets)
      .where(and(eq(documentAssets.copropertyId, ctx.copropertyId), eq(documentAssets.id, documentAssetId), isNull(documentAssets.deletedAt)))
      .limit(1);
    if (!doc) throw new AssetDocumentNotFoundError(documentAssetId);
    const [active] = await tx
      .select({ id: assetDocumentLinks.id })
      .from(assetDocumentLinks)
      .where(
        and(
          eq(assetDocumentLinks.copropertyId, ctx.copropertyId),
          eq(assetDocumentLinks.assetId, id),
          eq(assetDocumentLinks.documentAssetId, documentAssetId),
          isNull(assetDocumentLinks.unlinkedAt),
        ),
      )
      .limit(1);
    if (active) throw new AssetDocumentLinkedError(documentAssetId);

    const [link] = await tx
      .insert(assetDocumentLinks)
      .values({
        copropertyId: ctx.copropertyId,
        countryCode,
        assetId: id,
        documentAssetId,
        linkedBy: ctx.userId,
        idempotencyKey,
        requestHash: idempotencyKey ? hash : null,
      })
      .onConflictDoNothing()
      .returning();
    if (!link) throw new AssetDocumentLinkedError(documentAssetId);
    await emit(tx, ctx, countryCode, `asset:${id}`, "asset.document.linked.v1", { asset_id: id, document_asset_id: documentAssetId });
    return { value: { id: link.id, documentAssetId, linkedAt: link.linkedAt.toISOString() }, replayed: false };
  });
}

/** Unlink is a soft change: the row keeps `unlinked_at` for the history. The M16 document is not touched. */
export async function unlinkDocumentAsset(ctx: TenantContext, id: string, linkId: string): Promise<{ id: string; documentAssetId: string; unlinkedAt: string }> {
  return withTenantContext(ctx, async (tx) => {
    const row = await loadAsset(tx, ctx, id, true);
    const [updated] = await tx
      .update(assetDocumentLinks)
      .set({ unlinkedAt: new Date() })
      .where(
        and(
          eq(assetDocumentLinks.copropertyId, ctx.copropertyId),
          eq(assetDocumentLinks.assetId, id),
          eq(assetDocumentLinks.id, linkId),
          isNull(assetDocumentLinks.unlinkedAt),
        ),
      )
      .returning({ id: assetDocumentLinks.id, documentAssetId: assetDocumentLinks.documentAssetId, unlinkedAt: assetDocumentLinks.unlinkedAt });
    if (!updated) throw new AssetLinkNotFoundError(linkId);
    await emit(tx, ctx, row.countryCode, `asset:${id}`, "asset.document.unlinked.v1", { asset_id: id, link_id: linkId });
    return { id: updated.id, documentAssetId: updated.documentAssetId, unlinkedAt: updated.unlinkedAt!.toISOString() };
  });
}

