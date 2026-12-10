import {
  bigint,
  boolean,
  char,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgSequence,
  numeric,
  smallint,
  pgPolicy,
  pgTable,
  primaryKey,
  text,
  timestamp,
  jsonb,
  uniqueIndex,
  uuid,
  unique,
  type PgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth-schema.ts";

// RLS: every tenant table is read/written only through a transaction that sets
// app.coproperty_id / app.management_company_id (see tenant/rls.ts). Unset => NULL => no rows.
// NULLIF: after a transaction-local set_config ends, a custom GUC reads back as '' on a reused pooled
// connection, and ''::uuid raises an error instead of failing closed (PostgreSQL custom placeholders).
const currentCoproperty = sql`nullif(current_setting('app.coproperty_id', true), '')::uuid`;
const currentManagementCompany = sql`nullif(current_setting('app.management_company_id', true), '')::uuid`;
const currentUser = sql`current_setting('app.user_id', true)`;

/** Tenant isolation by coproperty_id (ADR-001). Same predicate for read and write. */
const copropertyIsolation = (name: string, column: PgColumn) =>
  pgPolicy(name, {
    as: "permissive",
    for: "all",
    to: "public",
    using: sql`${column} = ${currentCoproperty}`,
    withCheck: sql`${column} = ${currentCoproperty}`,
  });

// Platform operators (M2 platform_operator). Global, not tenant data: no coproperty_id.
// Written only by the owner connection (seed/ops). A user can read only their own grants.
export const platformRoleGrants = pgTable(
  "platform_role_grant",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    grantedAt: timestamp("granted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.role] }),
    check(
      "platform_role_grant_role_check",
      sql`${t.role} in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance', 'platform_sales')`,
    ),
    pgPolicy("platform_role_grant_self_select", {
      as: "permissive",
      for: "select",
      to: "public",
      using: sql`${t.userId} = ${currentUser}`,
    }),
  ],
).enableRLS();

/** True when the current app.user_id holds a platform_operator grant. */
const isPlatformOperator = sql`exists (select 1 from ${platformRoleGrants} as g where g.user_id = ${currentUser} and g.role = 'platform_operator')`;

export const managementCompanies = pgTable(
  "management_companies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legalName: text("legal_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    pgPolicy("management_companies_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.id} = ${currentManagementCompany}`,
      withCheck: sql`${t.id} = ${currentManagementCompany}`,
    }),
  ],
).enableRLS();

export const coproperties = pgTable(
  "coproperties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    managementCompanyId: uuid("management_company_id")
      .notNull()
      .references(() => managementCompanies.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    // Jurisdiction of the coproperty (ISO 3166-1 alpha-2). Drives jurisdiction_rule lookups (M1).
    countryCode: char("country_code", { length: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("coproperties_management_company_id_idx").on(t.managementCompanyId),
    pgPolicy("coproperties_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.id} = ${currentCoproperty}`,
      withCheck: sql`${t.id} = ${currentCoproperty}`,
    }),
    // Platform operators read every coproperty (support, directory). Permissive: OR-ed with tenant isolation.
    pgPolicy("coproperties_platform_operator_read", {
      as: "permissive",
      for: "select",
      to: "public",
      using: isPlatformOperator,
    }),
  ],
).enableRLS();

export const memberships = pgTable(
  "memberships",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    managementCompanyId: uuid("management_company_id")
      .notNull()
      .references(() => managementCompanies.id, { onDelete: "cascade" }),
    roles: text("roles").array().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.copropertyId] }),
    check(
      "memberships_roles_check",
      sql`cardinality(${t.roles}) >= 1 AND ${t.roles} <@ ARRAY['platform_operator','director','admin_ph','accountant','presidente_consejo','consejero','tesorero_consejo','secretario_consejo','revisor_fiscal','porteria','staff','residente','copropietario']::text[]`,
    ),
    index("memberships_coproperty_id_idx").on(t.copropertyId),
    // A user may always read their own memberships (needed to resolve tenant before a tenant context exists).
    pgPolicy("memberships_self_select", {
      as: "permissive",
      for: "select",
      to: "public",
      using: sql`${t.userId} = ${currentUser}`,
    }),
    pgPolicy("memberships_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
  ],
).enableRLS();

// ---- M1 Directorio (docs/specs/modulos/M1-directorio.md) -------------------------------------
// Composite (id, coproperty_id) unique keys let child tables reference a parent only within the
// same coproperty, so a row cannot link to another tenant's unit even if a caller passes a valid id.

// M67 / ADR-029: configurable spatial tree of a copropiedad (torre, bloque, manzana, etapa, piso, ...).
// The root is the coproperty itself (no row). depth 1 = direct child of the coproperty; max 6.
// Parent and child always belong to the same coproperty (composite FK), so the tree cannot cross tenants.
export const SPACE_NODE_KINDS = [
  "etapa",
  "agrupacion",
  "torre",
  "bloque",
  "manzana",
  "sector",
  "piso",
  "nivel",
  "zona",
] as const;
export const SPACE_NODE_MAX_DEPTH = 6;

export const spaceNodes = pgTable(
  "space_node",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"),
    kind: text("kind").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    depth: integer("depth").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("space_node_id_coproperty_unique").on(t.id, t.copropertyId),
    uniqueIndex("space_node_sibling_code_unique").on(
      t.copropertyId,
      sql`coalesce(${t.parentId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      t.code,
    ),
    foreignKey({
      name: "space_node_parent_coproperty_fk",
      columns: [t.copropertyId, t.parentId],
      foreignColumns: [t.copropertyId, t.id],
    }).onDelete("restrict"),
    check(
      "space_node_kind_check",
      sql`${t.kind} in (${sql.raw(SPACE_NODE_KINDS.map((k) => `'${k}'`).join(", "))})`,
    ),
    check("space_node_depth_check", sql`${t.depth} between 1 and ${sql.raw(String(SPACE_NODE_MAX_DEPTH))}`),
    check("space_node_code_check", sql`char_length(btrim(${t.code})) between 1 and 40`),
    check("space_node_name_check", sql`char_length(btrim(${t.name})) between 1 and 200`),
    copropertyIsolation("space_node_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ADR-030 / M67 S2: catalogue of unit kinds. Global (not tenant data): codes are stable identifiers in English,
// labels are es-CO for the UI. A unit points to one kind; unit_type stays as the legacy column until the API stops
// writing it. Seed rows live in migration 0040_unit_kind.
export const UNIT_KIND_DOMAINS = ["residencial", "comercial", "oficina", "industrial", "parqueadero", "turistico"] as const;

export const unitKinds = pgTable(
  "unit_kind",
  {
    code: text("code").primaryKey(),
    label: text("label").notNull(),
    domain: text("domain").notNull(),
    sort: integer("sort").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check(
      "unit_kind_domain_check",
      sql`${t.domain} in (${sql.raw(UNIT_KIND_DOMAINS.map((d) => `'${d}'`).join(", "))})`,
    ),
    check("unit_kind_code_check", sql`${t.code} ~ '^[a-z][a-z_]{1,39}$'`),
  ],
);

export const units = pgTable(
  "unit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    unitCode: text("unit_code").notNull(),
    unitType: text("unit_type").notNull(),
    // ADR-030 / M67 S2: kind from unit_kind. Backfilled from unit_type in 0040 (identity for the 5 legacy values).
    kindCode: text("kind_code").notNull(),
    floor: integer("floor"),
    // M67 / ADR-029: node that contains the unit (piso, lote, nivel). Null while the tree is not configured.
    nodeId: uuid("node_id"),
    areaM2: numeric("area_m2", { precision: 10, scale: 2 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("unit_coproperty_code_unique").on(t.copropertyId, t.unitCode),
    unique("unit_id_coproperty_unique").on(t.id, t.copropertyId),
    check(
      "unit_type_check",
      sql`${t.unitType} in ('apartamento', 'casa', 'local', 'parqueadero', 'deposito')`,
    ),
    foreignKey({
      name: "unit_kind_fk",
      columns: [t.kindCode],
      foreignColumns: [unitKinds.code],
    }),
    foreignKey({
      name: "unit_node_coproperty_fk",
      columns: [t.copropertyId, t.nodeId],
      foreignColumns: [spaceNodes.copropertyId, spaceNodes.id],
    }),
    copropertyIsolation("unit_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const persons = pgTable(
  "person",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    documentType: text("document_type").notNull(),
    documentNumber: text("document_number").notNull(),
    /** Link to the Better Auth user of this resident (M65 §2). Set on invitation acceptance; null until then. */
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    fullName: text("full_name").notNull(),
    email: text("email"),
    phone: text("phone"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("person_coproperty_full_name_idx").on(t.copropertyId, t.fullName),
    unique("person_coproperty_document_unique").on(
      t.copropertyId,
      t.documentType,
      t.documentNumber,
    ),
    unique("person_id_coproperty_unique").on(t.id, t.copropertyId),
    // One person row per user inside a coproperty. Null (no link yet) is not constrained.
    unique("person_coproperty_user_unique").on(t.copropertyId, t.userId),
    copropertyIsolation("person_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Recording consent per participant and room (M65 slice 4, G-LK-REC). A recording may start only when every
 * participant has a row here for the room. Provisional legal rules: RESOLVIDO-PROVISÓRIO, revisão jurídica pendente.
 */
export const recordingConsents = pgTable(
  "recording_consent",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    room: text("room").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    noticeVersion: text("notice_version").notNull(),
    consentedAt: timestamp("consented_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("recording_consent_room_user_unique").on(t.copropertyId, t.room, t.userId),
    copropertyIsolation("recording_consent_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Walkie-talkie channels per coproperty (M65 slice 10). Defaults are inserted on first use; admins add more. Each row's id
 * is the channel id in the room name, so a channel from another coproperty never resolves (RLS).
 */
export const walkieChannels = pgTable(
  "walkie_channel",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("walkie_channel_slug_unique").on(t.copropertyId, t.slug),
    copropertyIsolation("walkie_channel_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Security alerts per coproperty (M65 slice 11): a panic press or an emergency broadcast raised by a member of the
 * coproperty. Append-only from the API (insert, resolve); rows never leave their coproperty (RLS).
 */
export const securityAlerts = pgTable(
  "security_alert",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    raisedByUserId: text("raised_by_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    message: text("message"),
    location: text("location"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [
    index("security_alert_coproperty_created_idx").on(t.copropertyId, t.createdAt),
    copropertyIsolation("security_alert_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Edge appliances (ADR-031, M71 P1): one Frigate + MediaMTX box per coproperty. The appliance enrolls with a one-time
 * code, then authenticates with a client certificate whose fingerprint is stored here. Tenant bound (RLS).
 */
export const edgeDevices = pgTable(
  "edge_device",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("pending"),
    enrollmentCodeHash: text("enrollment_code_hash"),
    enrollmentExpiresAt: timestamp("enrollment_expires_at", { withTimezone: true }),
    certFingerprint: text("cert_fingerprint"),
    lastHeartbeatAt: timestamp("last_heartbeat_at", { withTimezone: true }),
    health: jsonb("health"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("edge_device_status_check", sql`${t.status} in ('pending', 'enrolled', 'disabled')`),
    uniqueIndex("edge_device_coproperty_name_uq").on(t.copropertyId, t.name),
    uniqueIndex("edge_device_cert_fingerprint_uq").on(t.certFingerprint),
    unique("edge_device_id_coproperty_uq").on(t.id, t.copropertyId),
    copropertyIsolation("edge_device_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Cameras behind an edge appliance. Stores only the logical key and metadata. The RTSP URL, with its credentials,
 * stays on the appliance and is never written here (ADR-031 §8).
 */
export const cameras = pgTable(
  "camera",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => edgeDevices.id, { onDelete: "cascade" }),
    cameraKey: text("camera_key").notNull(),
    name: text("name").notNull(),
    location: text("location"),
    purpose: text("purpose").notNull(),
    zoneKey: text("zone_key"),
    enabled: boolean("enabled").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("camera_purpose_check", sql`${t.purpose} in ('porteria', 'entrada', 'area_comun', 'perimetro', 'otro')`),
    uniqueIndex("camera_device_key_uq").on(t.deviceId, t.cameraKey),
    index("camera_coproperty_idx").on(t.copropertyId),
    unique("camera_id_coproperty_uq").on(t.id, t.copropertyId),
    foreignKey({
      columns: [t.deviceId, t.copropertyId],
      foreignColumns: [edgeDevices.id, edgeDevices.copropertyId],
      name: "camera_device_same_coproperty_fk",
    }).onDelete("cascade"),
    copropertyIsolation("camera_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Detection events received from an edge appliance (gp.edge.event.v1). Idempotent per coproperty by event_id.
 * The plate is stored only as an HMAC (plate_hash), never in clear text (M71 §5.1).
 */
export const edgeEvents = pgTable(
  "edge_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => edgeDevices.id, { onDelete: "cascade" }),
    cameraId: uuid("camera_id").references(() => cameras.id, { onDelete: "set null" }),
    eventId: uuid("event_id").notNull(),
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    score: numeric("score", { precision: 4, scale: 3 }).notNull(),
    plateHash: text("plate_hash"),
    snapshotRef: text("snapshot_ref"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("edge_event_kind_check", sql`${t.kind} in ('person', 'vehicle', 'lpr', 'perimeter', 'other')`),
    check("edge_event_score_check", sql`${t.score} >= 0 and ${t.score} <= 1`),
    uniqueIndex("edge_event_coproperty_event_uq").on(t.copropertyId, t.eventId),
    index("edge_event_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    foreignKey({
      columns: [t.deviceId, t.copropertyId],
      foreignColumns: [edgeDevices.id, edgeDevices.copropertyId],
      name: "edge_event_device_same_coproperty_fk",
    }).onDelete("cascade"),
    foreignKey({
      columns: [t.cameraId, t.copropertyId],
      foreignColumns: [cameras.id, cameras.copropertyId],
      name: "edge_event_camera_same_coproperty_fk",
    }),
    copropertyIsolation("edge_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Web push subscriptions per user and coproperty (M65 push slice). Rows are scoped to the coproperty by RLS and to the
 * user by the handlers. The endpoint is unique per user, so re-subscribing the same browser updates nothing.
 */
export const pushSubscriptions = pgTable(
  "push_subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("push_subscription_user_endpoint_unique").on(t.userId, t.endpoint),
    copropertyIsolation("push_subscription_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const unitMemberships = pgTable(
  "unit_membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    unitId: uuid("unit_id").notNull(),
    personId: uuid("person_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    role: text("role").notNull(),
    validFrom: date("valid_from").notNull(),
    validTo: date("valid_to"),
  },
  (t) => [
    foreignKey({
      name: "unit_membership_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("cascade"),
    foreignKey({
      name: "unit_membership_person_fk",
      columns: [t.personId, t.copropertyId],
      foreignColumns: [persons.id, persons.copropertyId],
    }).onDelete("cascade"),
    check("unit_membership_role_check", sql`${t.role} in ('copropietario', 'residente')`),
    // RN-4: at most one active copropietario per unit.
    uniqueIndex("unit_membership_one_active_owner")
      .on(t.unitId)
      .where(sql`${t.role} = 'copropietario' and ${t.validTo} is null`),
    index("unit_membership_coproperty_unit_idx").on(t.copropertyId, t.unitId),
    copropertyIsolation("unit_membership_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const coefficientVersions = pgTable(
  "coefficient_version",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    version: integer("version").notNull(),
    validFrom: date("valid_from").notNull(),
    validTo: date("valid_to"),
    status: text("status").notNull().default("draft"),
  },
  (t) => [
    unique("coefficient_version_coproperty_version_unique").on(t.copropertyId, t.version),
    unique("coefficient_version_id_coproperty_unique").on(t.id, t.copropertyId),
    check(
      "coefficient_version_status_check",
      sql`${t.status} in ('draft', 'published', 'superseded')`,
    ),
    copropertyIsolation("coefficient_version_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const coefficientValues = pgTable(
  "coefficient_value",
  {
    versionId: uuid("version_id").notNull(),
    unitId: uuid("unit_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    value: numeric("value", { precision: 10, scale: 6 }).notNull(),
  },
  (t) => [
    index("coefficient_value_unit_id_idx").on(t.unitId),
    primaryKey({ columns: [t.versionId, t.unitId] }),
    foreignKey({
      name: "coefficient_value_version_fk",
      columns: [t.versionId, t.copropertyId],
      foreignColumns: [coefficientVersions.id, coefficientVersions.copropertyId],
    }).onDelete("cascade"),
    foreignKey({
      name: "coefficient_value_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("cascade"),
    check("coefficient_value_non_negative", sql`${t.value} >= 0`),
    copropertyIsolation("coefficient_value_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Management company ↔ coproperty link. Tenant keys: both columns (spec M1). Read is allowed to
// the coproperty and to its management company; write is limited to the management company.
export const copropertyManagements = pgTable(
  "coproperty_management",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    managementCompanyId: uuid("management_company_id")
      .notNull()
      .references(() => managementCompanies.id, { onDelete: "cascade" }),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [
    check(
      "coproperty_management_status_check",
      sql`${t.status} in ('PENDING_ONBOARDING', 'ACTIVE', 'SUSPENDED', 'TRANSFERRING', 'TERMINATED')`,
    ),
    uniqueIndex("coproperty_management_one_active")
      .on(t.managementCompanyId, t.copropertyId)
      .where(sql`${t.endedAt} is null`),
    pgPolicy("coproperty_management_tenant_read", {
      as: "permissive",
      for: "select",
      to: "public",
      using: sql`${t.copropertyId} = ${currentCoproperty} or ${t.managementCompanyId} = ${currentManagementCompany}`,
    }),
    pgPolicy("coproperty_management_company_write", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
      withCheck: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
    }),
  ],
).enableRLS();

// Global reference data (no tenant). Written only by the owner connection (migrations/seed);
// gestiaph_app gets SELECT only (see migration grants). Every row cites its legal source.
export const jurisdictionRules = pgTable(
  "jurisdiction_rule",
  {
    countryCode: char("country_code", { length: 2 }).notNull(),
    ruleKey: text("rule_key").notNull(),
    ruleValue: jsonb("rule_value").notNull(),
    sourceRef: text("source_ref").notNull(),
    validFrom: date("valid_from").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.countryCode, t.ruleKey, t.validFrom] }),
    check("jurisdiction_rule_source_check", sql`length(${t.sourceRef}) > 0`),
  ],
);

// Platform table, not tenant data: a webhook arrives before any coproperty is resolved, so it has
// no coproperty_id and no RLS. Only the owner connection (db client) writes it; gestiaph_app has no grant.
export const wompiWebhookEvents = pgTable("wompi_webhook_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  // X-Event-Checksum after verification: idempotency key for redeliveries.
  checksum: text("checksum").notNull().unique(),
  event: text("event").notNull(),
  transactionId: text("transaction_id"),
  status: text("status"),
  payload: jsonb("payload").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("wompi_webhook_events_transaction_id_idx").on(t.transactionId),
]).enableRLS();

// ---- Event store (docs/architecture/adr/ADR-024-event-store-postgres.md) ---------------------------
// Append-only log written in the same transaction as domain state. Migration 0004 adds the trigger
// that blocks DELETE and UPDATE (except published_at, used by the outbox relay). Write events only
// through apps/api/src/events/event-store.ts.
export const eventStore = pgTable(
  "event_store",
  {
    seq: bigint("seq", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    eventId: uuid("event_id").notNull().defaultRandom().unique(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    streamId: text("stream_id").notNull(),
    streamVersion: integer("stream_version").notNull(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    actorUserId: text("actor_user_id"),
    correlationId: uuid("correlation_id"),
    causationId: uuid("causation_id"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (t) => [
    index("event_store_unpublished_idx").on(t.seq).where(sql`${t.publishedAt} IS NULL`),
    unique("event_store_stream_version_unique").on(t.copropertyId, t.streamId, t.streamVersion),
    check("event_store_stream_version_check", sql`${t.streamVersion} >= 1`),
    check(
      "event_store_type_check",
      sql`${t.type} ~ '^[a-z][a-z_]*\\.[a-z][a-z_]*\\.[a-z][a-z_]*\\.v[1-9][0-9]*$'`,
    ),
    copropertyIsolation("event_store_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- M2 acceso y roles (docs/specs/modulos/M2-acceso-roles.md, US-4, T-6, T-7) ----------------
// [PENDENTE-ASESOR] Q-3: retention per country_code is not defined; no purge job exists.

export const membershipInvitations = pgTable(
  "membership_invitation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    managementCompanyId: uuid("management_company_id")
      .notNull()
      .references(() => managementCompanies.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    roles: text("roles").array().notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    status: text("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    acceptedBy: text("accepted_by"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("membership_invitation_pending_email_uidx")
      .on(t.copropertyId, t.email)
      .where(sql`${t.status} = 'pending'`),
    check("membership_invitation_status_check", sql`${t.status} in ('pending','accepted','expired')`),
    check(
      "membership_invitation_email_check",
      sql`${t.email} = lower(btrim(${t.email})) AND ${t.email} LIKE '%@%'`,
    ),
    check(
      "membership_invitation_roles_check",
      sql`cardinality(${t.roles}) >= 1 AND ${t.roles} <@ ARRAY['director','admin_ph','accountant','presidente_consejo','consejero','tesorero_consejo','secretario_consejo','revisor_fiscal','porteria','staff','residente','copropietario']::text[]`,
    ),
    check(
      "membership_invitation_accepted_check",
      sql`(${t.status} = 'accepted') = (${t.acceptedBy} IS NOT NULL AND ${t.acceptedAt} IS NOT NULL)`,
    ),
    copropertyIsolation("membership_invitation_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Append-only. user_id and ip_address are PII. No FK on user_id so the trail survives account deletion.
export const accessAuditLog = pgTable(
  "access_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id").notNull(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    countryCode: char("country_code", { length: 2 }).notNull(),
    ipAddress: text("ip_address"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("access_audit_log_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    check(
      "access_audit_log_action_check",
      sql`${t.action} in ('coproperty.switch','invitation.create','invitation.accept')`,
    ),
    copropertyIsolation("access_audit_log_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M36 approvals. votes_cast is not stored: it is the count of approval_vote rows, so the counter and the votes
// cannot disagree. Ids keep the fixture format (`appr-001`) and are unique per coproperty (same as the operations tables).
// No FK on coproperty_id: the dev tenant store is the source of truth for copropertyId in dev auth.
export const approval = pgTable(
  "approval",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    title: text("title").notNull(),
    amountCop: bigint("amount_cop", { mode: "number" }),
    quorum: text("quorum").notNull(),
    votesRequired: integer("votes_required").notNull(),
    status: text("status").notNull().default("pending"),
    moduleRef: text("module_ref").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("approval_quorum_check", sql`${t.quorum} in ('double', 'triple', 'plenary')`),
    check("approval_votes_required_check", sql`${t.votesRequired} > 0`),
    check("approval_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    check("approval_module_ref_check", sql`${t.moduleRef} in ('M36', 'M32', 'M10')`),
    check("approval_amount_check", sql`${t.amountCop} is null or ${t.amountCop} >= 0`),
    copropertyIsolation("approval_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// One vote per (approval, voter). The composite FK ties a vote to an approval of the same coproperty.
export const approvalVote = pgTable(
  "approval_vote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull(),
    approvalId: text("approval_id").notNull(),
    voterUserId: text("voter_user_id").notNull(),
    votedAt: timestamp("voted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("approval_vote_approval_voter_unique").on(t.copropertyId, t.approvalId, t.voterUserId),
    foreignKey({
      columns: [t.copropertyId, t.approvalId],
      foreignColumns: [approval.copropertyId, approval.id],
      name: "approval_vote_approval_fk",
    }).onDelete("restrict"),
    copropertyIsolation("approval_vote_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- Operaciones (M5, M7, M11, M21): fixture arrays moved to Postgres --------------------------
// Text ids keep the fixture format (`pqrs-001`, `area-bbq`). Primary key (coproperty_id, id): the same
// id may exist in two coproperties. Generated ids come from a per-table sequence; the dev fixture row
// takes 001, so sequences start at 2. No FK on coproperty_id (same as approval_vote: dev-store copropertyId).
export const pqrsIdSeq = pgSequence("pqrs_id_seq", { startWith: 2 });
export const reservationIdSeq = pgSequence("reservation_id_seq", { startWith: 2 });
export const securityIncidentIdSeq = pgSequence("security_incident_id_seq", { startWith: 2 });

export const obligation = pgTable(
  "obligation",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    title: text("title").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    area: text("area").notNull(),
    councilSignatureRequired: boolean("council_signature_required").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("obligation_area_check", sql`${t.area} in ('SST', 'DIAN', 'SEGURO', 'ASCENSOR', 'LEGAL')`),
    copropertyIsolation("obligation_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const pqrs = pgTable(
  "pqrs",
  {
    id: text("id").notNull().default(sql`'pqrs-' || lpad(nextval('pqrs_id_seq')::text, 3, '0')`),
    copropertyId: uuid("coproperty_id").notNull(),
    // Per-coproperty radicado (#n), assigned by the API under an advisory lock; never reused (migration 0018).
    radicadoNumber: integer("radicado_number").notNull(),
    subject: text("subject").notNull(),
    typeCode: text("type_code").notNull(),
    routedTo: text("routed_to").notNull(),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    unique("pqrs_coproperty_radicado_unique").on(t.copropertyId, t.radicadoNumber),
    check("pqrs_radicado_number_check", sql`${t.radicadoNumber} > 0`),
    check("pqrs_routed_to_check", sql`${t.routedTo} in ('M5', 'M11', 'M21', 'M25', 'M33')`),
    check("pqrs_status_check", sql`${t.status} in ('open', 'in_progress', 'closed')`),
    copropertyIsolation("pqrs_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const commonArea = pgTable(
  "common_area",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    name: text("name").notNull(),
    maxOccupancy: integer("max_occupancy").notNull(),
    approvalMode: text("approval_mode").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("common_area_approval_mode_check", sql`${t.approvalMode} in ('auto', 'manual')`),
    copropertyIsolation("common_area_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const reservation = pgTable(
  "reservation",
  {
    id: text("id").notNull().default(sql`'res-' || lpad(nextval('reservation_id_seq')::text, 3, '0')`),
    copropertyId: uuid("coproperty_id").notNull(),
    areaId: text("area_id").notNull(),
    unitId: text("unit_id").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    guestCount: integer("guest_count").notNull(),
    status: text("status").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "reservation_area_fk",
      columns: [t.copropertyId, t.areaId],
      foreignColumns: [commonArea.copropertyId, commonArea.id],
    }).onDelete("cascade"),
    check("reservation_range_check", sql`${t.startsAt} < ${t.endsAt}`),
    check(
      "reservation_status_check",
      sql`${t.status} in ('pending', 'confirmed', 'rejected', 'cancelled')`,
    ),
    copropertyIsolation("reservation_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const workTask = pgTable(
  "work_task",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull(),
    priority: text("priority").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    // Migration 0030. Staff may update only the tasks assigned to it (CEO decision 2026-12-10).
    assigneeUserId: text("assignee_user_id"),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check(
      "work_task_status_check",
      sql`${t.status} in ('todo', 'in_progress', 'in_review', 'done', 'blocked')`,
    ),
    check("work_task_priority_check", sql`${t.priority} in ('routine', 'high', 'emergency')`),
    check(
      "work_task_source_type_check",
      sql`${t.sourceType} in ('manual', 'pqrs', 'mqtt', 'inspection', 'preventive_plan')`,
    ),
    copropertyIsolation("work_task_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const securityIncident = pgTable(
  "security_incident",
  {
    id: text("id").notNull().default(sql`'inc-' || lpad(nextval('security_incident_id_seq')::text, 3, '0')`),
    copropertyId: uuid("coproperty_id").notNull(),
    kind: text("kind").notNull(),
    severity: text("severity").notNull(),
    summary: text("summary").notNull(),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check(
      "security_incident_kind_check",
      sql`${t.kind} in ('novedad', 'incidente', 'hallazgo', 'entrega_turno')`,
    ),
    check("security_incident_severity_check", sql`${t.severity} in ('low', 'medium', 'high', 'critical')`),
    check(
      "security_incident_status_check",
      sql`${t.status} in ('radicado', 'en_investigacion', 'en_tramite', 'cerrado', 'archivado')`,
    ),
    copropertyIsolation("security_incident_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const sacTicket = pgTable(
  "sac_ticket",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    tier: text("tier").notNull(),
    subject: text("subject").notNull(),
    status: text("status").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("sac_ticket_tier_check", sql`${t.tier} in ('L2')`),
    check("sac_ticket_status_check", sql`${t.status} in ('open', 'escalated')`),
    copropertyIsolation("sac_ticket_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const visitorLog = pgTable(
  "visitor_log",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    visitorName: text("visitor_name").notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    copropertyIsolation("visitor_log_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const parcel = pgTable(
  "parcel",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull(),
    recipientUnit: text("recipient_unit").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    copropertyIsolation("parcel_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export type ManagementCompany = typeof managementCompanies.$inferSelect;
export type Coproperty = typeof coproperties.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Unit = typeof units.$inferSelect;
export type Person = typeof persons.$inferSelect;
export type MembershipInvitation = typeof membershipInvitations.$inferSelect;

export * from "./auth-schema.ts";

// M52-14: contactos de plantão por copropiedad (migración 0029). Solo admin_ph escribe; la API lo verifica.
export const oncallContact = pgTable(
  "oncall_contact",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    fullName: text("full_name").notNull(),
    phone: text("phone").notNull(),
    schedule: text("schedule").notNull(),
    escalationOrder: integer("escalation_order").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("oncall_contact_order_unique").on(t.copropertyId, t.escalationOrder),
    check("oncall_contact_name_check", sql`char_length(btrim(${t.fullName})) between 1 and 200`),
    check("oncall_contact_phone_check", sql`char_length(btrim(${t.phone})) between 1 and 40`),
    check("oncall_contact_schedule_check", sql`char_length(btrim(${t.schedule})) between 1 and 200`),
    check("oncall_contact_order_check", sql`${t.escalationOrder} between 1 and 10`),
    copropertyIsolation("oncall_contact_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const oncallContactAudit = pgTable(
  "oncall_contact_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    contactId: uuid("contact_id").notNull(),
    action: text("action").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("oncall_contact_audit_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    check("oncall_contact_audit_action_check", sql`${t.action} in ('create', 'update', 'delete')`),
    copropertyIsolation("oncall_contact_audit_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M70 Wi-Fi áreas comunes, fatia 1: credenciales de hotspot de residentes. Solo se guarda el hash bcrypt (PAP en RADIUS).
// La senha de convidado nunca se persiste: se deriva en el momento de la lectura (ver modules/wifi/guest-password.ts).
export const wifiCredential = pgTable(
  "wifi_credential",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    hashVersion: integer("hash_version").notNull().default(1),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    unique("wifi_credential_username_unique").on(t.copropertyId, t.username),
    check("wifi_credential_status_check", sql`${t.status} in ('active', 'revoked')`),
    check("wifi_credential_username_check", sql`${t.username} ~ '^[a-z0-9._-]{3,32}$'`),
    check("wifi_credential_hash_check", sql`char_length(${t.passwordHash}) between 20 and 200`),
    copropertyIsolation("wifi_credential_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M70 fatia 2b (pre-prod): un NAS por fila, ligado a una copropiedad. La API key de FreeRADIUS se guarda solo como
// SHA-256 (alta entropía, sin sal necesaria). El secreto RADIUS del NAS debe ser recuperable por el protocolo, así
// que se guarda cifrado con AES-256-GCM (radius_secret_enc), nunca en claro.
export const wifiNasDevice = pgTable(
  "wifi_nas_device",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    nasIdentifier: text("nas_identifier").notNull(),
    model: text("model").notNull(),
    apiKeyHash: text("api_key_hash").notNull(),
    apiKeyVersion: integer("api_key_version").notNull().default(1),
    radiusSecretEnc: text("radius_secret_enc").notNull(),
    radiusSecretVersion: integer("radius_secret_version").notNull().default(1),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
  },
  (t) => [
    unique("wifi_nas_device_identifier_unique").on(t.copropertyId, t.nasIdentifier),
    check("wifi_nas_device_model_check", sql`${t.model} in ('mikrotik', 'unifi')`),
    check("wifi_nas_device_status_check", sql`${t.status} in ('active', 'disabled')`),
    check("wifi_nas_device_identifier_check", sql`${t.nasIdentifier} ~ '^[A-Za-z0-9._-]{1,64}$'`),
    copropertyIsolation("wifi_nas_device_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M16 documentos y contratos (docs/specs/modulos/M16-documentos-contratos.md §5). Every table is tenant data: RLS by
// coproperty_id, FORCE in migration 0057. Bytes never enter the database: document_version.storage_ref is a
// tenant-scoped key resolved by the storage adapter (RN-5). The jurisdiction rules the module reads live in the
// global jurisdiction_rule table (rule_key `document.package`, `retention.<category>`).
export const DOCUMENT_CATEGORIES = ["GOV", "REG", "LEG", "FIN", "PRV", "INS", "SST"] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];
export const DOCUMENT_STATUSES = ["draft", "in_review", "approved", "published", "superseded", "archived"] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const documentFolders = pgTable(
  "document_folder",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    category: text("category").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("document_folder_unique").on(t.copropertyId, t.category, t.name),
    unique("document_folder_id_coproperty_unique").on(t.id, t.copropertyId),
    check("document_folder_category_check", sql`${t.category} in ('GOV','REG','LEG','FIN','PRV','INS','SST')`),
    check("document_folder_name_check", sql`char_length(${t.name}) between 1 and 120`),
    copropertyIsolation("document_folder_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const documentAssets = pgTable(
  "document_asset",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    folderId: uuid("folder_id").notNull(),
    title: text("title").notNull(),
    status: text("status").notNull().default("draft"),
    currentVersionId: uuid("current_version_id"),
    /** M36 approval that moved the asset to `approved` (RN-7). One approval backs at most one asset. */
    approvalId: text("approval_id"),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    idempotencyKey: text("idempotency_key"),
    requestHash: char("request_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.folderId, t.copropertyId],
      foreignColumns: [documentFolders.id, documentFolders.copropertyId],
      name: "document_asset_folder_fk",
    }),
    index("document_asset_status_idx").on(t.copropertyId, t.status),
    index("document_asset_folder_idx").on(t.copropertyId, t.folderId),
    unique("document_asset_id_coproperty_unique").on(t.id, t.copropertyId),
    uniqueIndex("document_asset_idempotency_unique")
      .on(t.copropertyId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
    uniqueIndex("document_asset_approval_unique")
      .on(t.copropertyId, t.approvalId)
      .where(sql`${t.approvalId} is not null`),
    check(
      "document_asset_status_check",
      sql`${t.status} in ('draft','in_review','approved','published','superseded','archived')`,
    ),
    check("document_asset_title_check", sql`char_length(${t.title}) between 1 and 200`),
    copropertyIsolation("document_asset_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const documentVersions = pgTable(
  "document_version",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    versionNo: integer("version_no").notNull(),
    storageRef: text("storage_ref").notNull(),
    sha256: char("sha256", { length: 64 }).notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    fileName: text("file_name"),
    createdBy: text("created_by").notNull(),
    idempotencyKey: text("idempotency_key"),
    requestHash: char("request_hash", { length: 64 }),
    /** Set when a newer version of the same asset is published (version-level `superseded`, M16 D-11). */
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [documentAssets.id, documentAssets.copropertyId],
      name: "document_version_asset_fk",
    }),
    unique("document_version_asset_no_unique").on(t.assetId, t.versionNo),
    unique("document_version_id_coproperty_unique").on(t.id, t.copropertyId),
    index("document_version_sha_idx").on(t.copropertyId, t.sha256),
    uniqueIndex("document_version_idempotency_unique")
      .on(t.copropertyId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
    check("document_version_no_check", sql`${t.versionNo} >= 1`),
    check("document_version_sha_check", sql`${t.sha256} ~ '^[0-9a-f]{64}$'`),
    check("document_version_size_check", sql`${t.sizeBytes} > 0`),
    // RN-5: the storage key is a relative, tenant-scoped path made of the three ids; no traversal, no absolute path.
    check(
      "document_version_storage_ref_check",
      sql`${t.storageRef} ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}$'`,
    ),
    copropertyIsolation("document_version_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const documentPublications = pgTable(
  "document_publication",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    versionId: uuid("version_id").notNull(),
    publishedBy: text("published_by").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
    audience: text("audience").notNull().default("residents"),
    /** Set when a newer publication of the same asset replaces this one, or the asset is archived. */
    retiredAt: timestamp("retired_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [documentAssets.id, documentAssets.copropertyId],
      name: "document_publication_asset_fk",
    }),
    foreignKey({
      columns: [t.versionId, t.copropertyId],
      foreignColumns: [documentVersions.id, documentVersions.copropertyId],
      name: "document_publication_version_fk",
    }),
    uniqueIndex("document_publication_active_unique")
      .on(t.versionId)
      .where(sql`${t.retiredAt} is null`),
    index("document_publication_asset_idx").on(t.copropertyId, t.assetId),
    check("document_publication_audience_check", sql`${t.audience} in ('residents')`),
    copropertyIsolation("document_publication_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// RN-11: append-only. gestiaph_app has SELECT and INSERT only, and a trigger rejects UPDATE and DELETE for every role.
export const documentAccessLog = pgTable(
  "document_access_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    versionId: uuid("version_id"),
    actorUserId: text("actor_user_id").notNull(),
    action: text("action").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [documentAssets.id, documentAssets.copropertyId],
      name: "document_access_log_asset_fk",
    }),
    index("document_access_log_asset_idx").on(t.copropertyId, t.assetId, t.createdAt),
    check("document_access_log_action_check", sql`${t.action} in ('view','download')`),
    copropertyIsolation("document_access_log_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Mirror of an M36 signature envelope (RN-7). Rows exist only after G-LEGAL-ESIGN opens; the status is copied from M36
// and never decides the document state on its own.
export const documentSignatureRequests = pgTable(
  "document_signature_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    versionId: uuid("version_id").notNull(),
    m36EnvelopeId: text("m36_envelope_id").notNull(),
    mirroredStatus: text("mirrored_status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.versionId, t.copropertyId],
      foreignColumns: [documentVersions.id, documentVersions.copropertyId],
      name: "document_signature_request_version_fk",
    }),
    unique("document_signature_request_envelope_unique").on(t.copropertyId, t.m36EnvelopeId),
    check(
      "document_signature_request_status_check",
      sql`${t.mirroredStatus} in ('pending','completed','declined','expired')`,
    ),
    copropertyIsolation("document_signature_request_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// RN-7: an M36 approval is consumed once, for one version of one asset, for good. Reusing it on a later version or on
// another asset fails the unique key. Rows are never updated or deleted by the app role.
export const documentApprovalUses = pgTable(
  "document_approval_use",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    approvalId: text("approval_id").notNull(),
    assetId: uuid("asset_id").notNull(),
    versionId: uuid("version_id").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.versionId, t.copropertyId],
      foreignColumns: [documentVersions.id, documentVersions.copropertyId],
      name: "document_approval_use_version_fk",
    }),
    unique("document_approval_use_unique").on(t.copropertyId, t.approvalId),
    copropertyIsolation("document_approval_use_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Single-use download grant (CEO decision 2026-12-10): the signed URL carries the grant id, bound to one asset and one
// version. The file route consumes the grant atomically, so a copied URL fails the second time.
export const documentDownloadGrants = pgTable(
  "document_download_grant",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    assetId: uuid("asset_id").notNull(),
    versionId: uuid("version_id").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.versionId, t.copropertyId],
      foreignColumns: [documentVersions.id, documentVersions.copropertyId],
      name: "document_download_grant_version_fk",
    }),
    index("document_download_grant_expiry_idx").on(t.copropertyId, t.expiresAt),
    copropertyIsolation("document_download_grant_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M26 seguros y riesgos (docs/specs/modulos/M26-seguros.md §5). Every table is tenant data: RLS by coproperty_id, FORCE in
// migration 0076. Table names carry the insurance_ prefix (M16 uses document_). Money is bigint minor units (RN-8); the
// currency and the time zone come from the country pack (jurisdiction_rule `insurance.package`), never from code.
// Links to other modules are by id: M16 document_asset (composite FK), M21 security_incident (composite FK), M23 asset (plain
// uuid, no FK until M23 lands). The policy kind list is pack data, so it has no CHECK here.
export const INSURANCE_POLICY_STATUSES = ["vigente", "renovada", "cancelada"] as const;
export type InsurancePolicyStatus = (typeof INSURANCE_POLICY_STATUSES)[number];
export const INSURANCE_CLAIM_STATUSES = [
  "reported",
  "under_review",
  "approved",
  "partially_paid",
  "paid",
  "rejected",
  "closed",
] as const;
export type InsuranceClaimStatus = (typeof INSURANCE_CLAIM_STATUSES)[number];
export const INSURANCE_CLAIM_DOCUMENT_KINDS = ["reclamacion", "peritaje", "pago"] as const;
export const INSURANCE_PAYEE_KINDS = ["copropiedad", "proveedor", "tercero"] as const;
export const INSURANCE_ALERT_THRESHOLDS = [30, 60, 90] as const;
export const INSURANCE_APPROVAL_PURPOSES = ["renewal", "cancellation"] as const;

export const insurancePolicies = pgTable(
  "insurance_policy",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    insurerName: text("insurer_name").notNull(),
    policyNumber: text("policy_number").notNull(),
    policyKind: text("policy_kind").notNull(),
    coverageSummary: text("coverage_summary"),
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }).notNull(),
    premiumMinor: bigint("premium_minor", { mode: "number" }).notNull(),
    deductibleMinor: bigint("deductible_minor", { mode: "number" }).notNull(),
    currencyCode: char("currency_code", { length: 3 }).notNull(),
    /** Stored lifecycle (RN-9). `por_vencer` and `vencida` are derived from end_date on read (rules.ts policyState). */
    status: text("status").notNull().default("vigente"),
    renewedFromPolicyId: uuid("renewed_from_policy_id"),
    cancelledOn: date("cancelled_on", { mode: "string" }),
    /** Set once by the daily job when policy.expired is appended to the event store (M44 consumes it). */
    expiryNotifiedAt: timestamp("expiry_notified_at", { withTimezone: true }),
    createdBy: text("created_by").notNull(),
    /** Mandatory (M26 §6, H2): every write that moves an amount is replayable by key. */
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: char("request_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("insurance_policy_id_coproperty_unique").on(t.id, t.copropertyId),
    foreignKey({
      columns: [t.renewedFromPolicyId, t.copropertyId],
      foreignColumns: [t.id, t.copropertyId],
      name: "insurance_policy_renewed_from_fk",
    }),
    index("insurance_policy_end_idx").on(t.copropertyId, t.endDate, t.id),
    uniqueIndex("insurance_policy_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    check("insurance_policy_dates_check", sql`${t.endDate} >= ${t.startDate}`),
    check("insurance_policy_premium_check", sql`${t.premiumMinor} >= 0`),
    check("insurance_policy_deductible_check", sql`${t.deductibleMinor} >= 0`),
    check("insurance_policy_status_check", sql`${t.status} in ('vigente', 'renovada', 'cancelada')`),
    check(
      "insurance_policy_cancelled_check",
      sql`(${t.status} = 'cancelada') = (${t.cancelledOn} is not null)`,
    ),
    check("insurance_policy_insurer_check", sql`char_length(btrim(${t.insurerName})) between 1 and 200`),
    check("insurance_policy_number_check", sql`char_length(btrim(${t.policyNumber})) between 1 and 60`),
    check("insurance_policy_kind_check", sql`char_length(${t.policyKind}) between 1 and 40`),
    check("insurance_policy_currency_check", sql`${t.currencyCode} ~ '^[A-Z]{3}$'`),
    check("insurance_policy_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    copropertyIsolation("insurance_policy_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Asset link (M23 asset id, plain uuid: no FK until the M23 table exists). A policy covers several assets; an asset may have several policies.
export const insurancePolicyAssets = pgTable(
  "insurance_policy_asset",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    policyId: uuid("policy_id").notNull(),
    assetId: uuid("asset_id").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.policyId, t.copropertyId],
      foreignColumns: [insurancePolicies.id, insurancePolicies.copropertyId],
      name: "insurance_policy_asset_policy_fk",
    }).onDelete("restrict"),
    unique("insurance_policy_asset_unique").on(t.policyId, t.assetId),
    index("insurance_policy_asset_asset_idx").on(t.copropertyId, t.assetId),
    copropertyIsolation("insurance_policy_asset_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// One row per (policy, threshold): RN-2 idempotency. The job inserts with ON CONFLICT DO NOTHING and emits only on insert.
export const insurancePolicyAlerts = pgTable(
  "insurance_policy_alert",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    policyId: uuid("policy_id").notNull(),
    thresholdDays: smallint("threshold_days").notNull(),
    /** When the renewal_due event was appended. Delivery to people is M6's job (ADR-020), not this row's. */
    sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.policyId, t.copropertyId],
      foreignColumns: [insurancePolicies.id, insurancePolicies.copropertyId],
      name: "insurance_policy_alert_policy_fk",
    }).onDelete("restrict"),
    unique("insurance_policy_alert_unique").on(t.policyId, t.thresholdDays),
    check("insurance_policy_alert_threshold_check", sql`${t.thresholdDays} in (30, 60, 90)`),
    copropertyIsolation("insurance_policy_alert_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const insuranceClaims = pgTable(
  "insurance_claim",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    policyId: uuid("policy_id").notNull(),
    /** M21 security_incident id (composite FK, same coproperty). */
    incidentId: text("incident_id"),
    /** M23 asset id, plain uuid (no FK until M23 lands). */
    assetId: uuid("asset_id"),
    insurerClaimNumber: text("insurer_claim_number"),
    occurredOn: date("occurred_on", { mode: "string" }).notNull(),
    description: text("description").notNull(),
    /** State as reported by the insurer (see INSURANCE_CLAIM_STATUSES; the transitions live in rules.ts). */
    insurerStatus: text("insurer_status").notNull().default("reported"),
    amountClaimedMinor: bigint("amount_claimed_minor", { mode: "number" }).notNull(),
    /** Cumulative paid amount, maintained by the payment ledger in the same transaction. Null until the first payment. */
    amountPaidMinor: bigint("amount_paid_minor", { mode: "number" }),
    payeeKind: text("payee_kind"),
    /** Neutral reference of the payee (for example a supplier id). Never a personal name (Q-3, Ley 1581 pending). */
    payeeRef: text("payee_ref"),
    createdBy: text("created_by").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: char("request_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("insurance_claim_id_coproperty_unique").on(t.id, t.copropertyId),
    foreignKey({
      columns: [t.policyId, t.copropertyId],
      foreignColumns: [insurancePolicies.id, insurancePolicies.copropertyId],
      name: "insurance_claim_policy_fk",
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.copropertyId, t.incidentId],
      foreignColumns: [securityIncident.copropertyId, securityIncident.id],
      name: "insurance_claim_incident_fk",
    }).onDelete("restrict"),
    index("insurance_claim_policy_idx").on(t.copropertyId, t.policyId, t.occurredOn, t.id),
    uniqueIndex("insurance_claim_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    check("insurance_claim_amount_check", sql`${t.amountClaimedMinor} > 0`),
    check(
      "insurance_claim_paid_check",
      sql`${t.amountPaidMinor} is null or (${t.amountPaidMinor} >= 0 and ${t.amountPaidMinor} <= ${t.amountClaimedMinor})`,
    ),
    check(
      "insurance_claim_status_check",
      sql`${t.insurerStatus} in ('reported','under_review','approved','partially_paid','paid','rejected','closed')`,
    ),
    // A claim the insurer reports as paid has paid exactly the claimed amount (RN-8 consistency).
    check(
      "insurance_claim_paid_status_check",
      sql`${t.insurerStatus} <> 'paid' or (${t.amountPaidMinor} is not null and ${t.amountPaidMinor} = ${t.amountClaimedMinor})`,
    ),
    check(
      "insurance_claim_payee_kind_check",
      sql`${t.payeeKind} is null or ${t.payeeKind} in ('copropiedad', 'proveedor', 'tercero')`,
    ),
    // M2: a payment cannot exist without a declared payee kind (the payout must name who receives it).
    check("insurance_claim_payee_before_payment_check", sql`${t.amountPaidMinor} is null or ${t.payeeKind} is not null`),
    check("insurance_claim_payee_ref_check", sql`${t.payeeRef} is null or char_length(${t.payeeRef}) between 1 and 64`),
    check("insurance_claim_description_check", sql`char_length(btrim(${t.description})) between 1 and 2000`),
    check(
      "insurance_claim_number_check",
      sql`${t.insurerClaimNumber} is null or char_length(${t.insurerClaimNumber}) between 1 and 60`,
    ),
    copropertyIsolation("insurance_claim_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M16 document link by asset id (composite FK to document_asset, same coproperty). `kind` is the document's role in the claim.
export const insuranceClaimDocuments = pgTable(
  "insurance_claim_document",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    claimId: uuid("claim_id").notNull(),
    documentAssetId: uuid("document_asset_id").notNull(),
    kind: text("kind").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.claimId, t.copropertyId],
      foreignColumns: [insuranceClaims.id, insuranceClaims.copropertyId],
      name: "insurance_claim_document_claim_fk",
    }).onDelete("restrict"),
    foreignKey({
      columns: [t.documentAssetId, t.copropertyId],
      foreignColumns: [documentAssets.id, documentAssets.copropertyId],
      name: "insurance_claim_document_asset_fk",
    }).onDelete("restrict"),
    unique("insurance_claim_document_unique").on(t.claimId, t.documentAssetId),
    check("insurance_claim_document_kind_check", sql`${t.kind} in ('reclamacion', 'peritaje', 'pago')`),
    copropertyIsolation("insurance_claim_document_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Payment ledger (append-only, like document_access_log): one row per payment, idempotent by Idempotency-Key.
export const insuranceClaimPayments = pgTable(
  "insurance_claim_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    claimId: uuid("claim_id").notNull(),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    cumulativeMinor: bigint("cumulative_minor", { mode: "number" }).notNull(),
    createdBy: text("created_by").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: char("request_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.claimId, t.copropertyId],
      foreignColumns: [insuranceClaims.id, insuranceClaims.copropertyId],
      name: "insurance_claim_payment_claim_fk",
    }).onDelete("restrict"),
    uniqueIndex("insurance_claim_payment_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    check("insurance_claim_payment_amount_check", sql`${t.amountMinor} > 0`),
    check("insurance_claim_payment_cumulative_check", sql`${t.cumulativeMinor} >= ${t.amountMinor}`),
    copropertyIsolation("insurance_claim_payment_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Matriz de riesgos ligera (spec §5). Scale 1-5 for probability and impact is [DECIDIDO-CEO 2026-12-10, revogável]; score is stored at write.
export const insuranceRiskItems = pgTable(
  "insurance_risk_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    area: text("area").notNull(),
    riskDescription: text("risk_description").notNull(),
    probability: smallint("probability").notNull(),
    impact: smallint("impact").notNull(),
    score: smallint("score").notNull(),
    mitigationPlan: text("mitigation_plan").notNull(),
    reviewDueOn: date("review_due_on", { mode: "string" }).notNull(),
    /** The review_due_on value for which risk.review_due was last appended. Equal values mean "already notified". */
    reviewNotifiedFor: date("review_notified_for", { mode: "string" }),
    ownerUserId: text("owner_user_id").notNull(),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("insurance_risk_item_id_coproperty_unique").on(t.id, t.copropertyId),
    index("insurance_risk_item_review_idx").on(t.copropertyId, t.reviewDueOn, t.id),
    check("insurance_risk_probability_check", sql`${t.probability} between 1 and 5`),
    check("insurance_risk_impact_check", sql`${t.impact} between 1 and 5`),
    check("insurance_risk_score_check", sql`${t.score} = ${t.probability} * ${t.impact}`),
    check("insurance_risk_area_check", sql`char_length(btrim(${t.area})) between 1 and 60`),
    check("insurance_risk_description_check", sql`char_length(btrim(${t.riskDescription})) between 1 and 500`),
    check("insurance_risk_mitigation_check", sql`char_length(btrim(${t.mitigationPlan})) between 1 and 1000`),
    check("insurance_risk_owner_check", sql`char_length(${t.ownerUserId}) between 1 and 64`),
    copropertyIsolation("insurance_risk_item_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// RN-7 analogue for M36: a council approval (by acta) backs one renewal or one cancellation, once, for good.
export const insuranceApprovalUses = pgTable(
  "insurance_approval_use",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    approvalId: text("approval_id").notNull(),
    purpose: text("purpose").notNull(),
    policyId: uuid("policy_id").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.policyId, t.copropertyId],
      foreignColumns: [insurancePolicies.id, insurancePolicies.copropertyId],
      name: "insurance_approval_use_policy_fk",
    }).onDelete("restrict"),
    unique("insurance_approval_use_unique").on(t.copropertyId, t.approvalId),
    check("insurance_approval_use_purpose_check", sql`${t.purpose} in ('renewal', 'cancellation')`),
    copropertyIsolation("insurance_approval_use_tenant_isolation", t.copropertyId),
  ],
).enableRLS();
