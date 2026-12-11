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
// the coproperty and to its management company. Nobody in the application creates the link: gestiaph_app has no INSERT
// grant, and the owner connection (platform operator, under the coproperty's scope) is the only writer for now; the
// invitation-acceptance flow is a follow-up. The management company and the coproperty each change status and ended_at
// of their own links, through separate UPDATE policies. The status guard trigger (migration 0083) limits the transitions
// and makes TERMINATED final. Nobody deletes a link: it is terminated via status/ended_at.
// The column grant (migration 0083) limits UPDATE to status and ended_at, so coproperty_id and
// management_company_id cannot change, and gestiaph_app has no DELETE.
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
    // Owner only (migration 0083). gestiaph_app has no INSERT grant, so no application session creates a link, whatever
    // its app.coproperty_id is. FORCE RLS applies this policy to the owner connection, so it needs this policy too.
    pgPolicy("coproperty_management_owner_insert", {
      as: "permissive",
      for: "insert",
      to: "gestiaph_owner",
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
    // The management company updates its own links only. WITH CHECK keeps the row on its own management company.
    pgPolicy("coproperty_management_company_update", {
      as: "permissive",
      for: "update",
      to: "public",
      using: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
      withCheck: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
    }),
    // The coproperty may end its own link. WITH CHECK keeps the row on its own coproperty.
    pgPolicy("coproperty_management_coproperty_update", {
      as: "permissive",
      for: "update",
      to: "public",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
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

// M69 intranet del residente, fatia 1 (migración 0083): novedades, comunicados y utilidades de la copropiedad.
export const intranetPost = pgTable(
  "intranet_post",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audience: text("audience").notNull().default("all"),
    status: text("status").notNull().default("draft"),
    pinned: boolean("pinned").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    authorUserId: text("author_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("intranet_post_feed_idx").on(t.copropertyId, t.status, t.pinned.desc(), t.publishedAt.desc(), t.id.desc()),
    check("intranet_post_kind_check", sql`${t.kind} in ('news', 'notice', 'utility')`),
    check("intranet_post_audience_check", sql`${t.audience} in ('all', 'owners')`),
    check("intranet_post_status_check", sql`${t.status} in ('draft', 'published', 'archived')`),
    check("intranet_post_title_check", sql`char_length(btrim(${t.title})) between 1 and 200`),
    check("intranet_post_body_check", sql`char_length(btrim(${t.body})) between 1 and 20000`),
    check(
      "intranet_post_published_check",
      sql`(${t.status} = 'published') = (${t.publishedAt} is not null) or ${t.status} = 'archived'`,
    ),
    check(
      "intranet_post_expiry_check",
      sql`${t.expiresAt} is null or ${t.publishedAt} is null or ${t.expiresAt} > ${t.publishedAt}`,
    ),
    copropertyIsolation("intranet_post_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const intranetPostAudit = pgTable(
  "intranet_post_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    postId: uuid("post_id").notNull(),
    action: text("action").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("intranet_post_audit_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    check("intranet_post_audit_action_check", sql`${t.action} in ('create', 'update', 'publish', 'archive')`),
    copropertyIsolation("intranet_post_audit_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M17 Encuestas y votación ligera (spec docs/specs/modulos/M17-encuestas.md §5).
// Migration number is allocated by the CTO thread; do not generate the migration before it is assigned.
// Vote identity: poll_vote keeps unit_id (one vote per unit, RN-3). In anonymous mode voter_person_id stays NULL.
export const poll = pgTable(
  "poll",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull(),
    title: text("title").notNull(),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("draft"),
    opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
    closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
    disclaimerKey: text("disclaimer_key").notNull(),
    oneVotePerUnit: boolean("one_vote_per_unit").notNull().default(true),
    allowChange: boolean("allow_change").notNull().default(false),
    anonymous: boolean("anonymous").notNull().default(false),
    maxChoices: integer("max_choices").notNull().default(1),
    allowResidents: boolean("allow_residents").notNull().default(false),
    liveResults: boolean("live_results").notNull().default(false),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    check("poll_kind_check", sql`${t.kind} in ('sondeo', 'votacion_simple', 'votacion_multiple', 'likert')`),
    check("poll_status_check", sql`${t.status} in ('draft', 'published', 'closed')`),
    check("poll_window_check", sql`${t.closesAt} > ${t.opensAt}`),
    check("poll_max_choices_check", sql`${t.maxChoices} >= 1`),
    unique("poll_coproperty_id_unique").on(t.copropertyId, t.id),
    copropertyIsolation("poll_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const pollOption = pgTable(
  "poll_option",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull(),
    pollId: uuid("poll_id").notNull(),
    label: text("label").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [
    unique("poll_option_position_unique").on(t.pollId, t.position),
    index("poll_option_poll_idx").on(t.pollId),
    foreignKey({
      name: "poll_option_poll_fk",
      columns: [t.copropertyId, t.pollId],
      foreignColumns: [poll.copropertyId, poll.id],
    }).onDelete("cascade"),
    copropertyIsolation("poll_option_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Receipt: proves one vote per unit (RN-3) and records when it was cast. It holds no choices.
// voter_person_id stays NULL in anonymous polls.
export const pollVote = pgTable(
  "poll_vote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull(),
    pollId: uuid("poll_id").notNull(),
    unitId: uuid("unit_id").notNull(),
    voterPersonId: uuid("voter_person_id"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // One vote per unit per poll (RN-3). The store also enforces this in the decision; this is the last guard.
    unique("poll_vote_unit_unique").on(t.pollId, t.unitId),
    foreignKey({
      name: "poll_vote_poll_fk",
      columns: [t.copropertyId, t.pollId],
      foreignColumns: [poll.copropertyId, poll.id],
    }).onDelete("cascade"),
    copropertyIsolation("poll_vote_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Ballot: the choices only, with no timestamp and no unit. Anonymous ballots have receipt_id NULL, so they cannot
// be linked to a receipt. Non-anonymous ballots keep receipt_id (plain uuid, no FK) so a changed vote can replace them.
export const pollBallot = pgTable(
  "poll_ballot",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull(),
    pollId: uuid("poll_id").notNull(),
    receiptId: uuid("receipt_id"),
    optionIds: uuid("option_ids").array().notNull(),
  },
  (t) => [
    index("poll_ballot_poll_idx").on(t.pollId),
    foreignKey({
      name: "poll_ballot_poll_fk",
      columns: [t.copropertyId, t.pollId],
      foreignColumns: [poll.copropertyId, poll.id],
    }).onDelete("cascade"),
    copropertyIsolation("poll_ballot_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- M42 Agent OS core (migration 0093; PR2): mandates, runs, tool calls, approvals, kill switch.
// Rules: tool_calls is append-only (triggers on UPDATE, DELETE and TRUNCATE; no grant beyond SELECT and INSERT);
// ai_runs and approval_requests and kill_switch change only granted columns, through transition triggers; no table
// grants DELETE to the app role. Money: value_limit_minor is COP minor unit; cost_micro_usd is micro-USD (bigint).
// No free text in tool_calls: only hashes and identifiers.

// Mandate approved by the coproperty for an agent: which modules and tools, and up to what value (COP minor unit).
export const agentMandates = pgTable(
  "agent_mandates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    agentId: uuid("agent_id").notNull(),
    modules: text("modules").array().notNull(),
    tools: text("tools").array().notNull(),
    valueLimitMinor: bigint("value_limit_minor", { mode: "number" }).notNull(),
    approvedTextRef: text("approved_text_ref").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("agent_mandates_coproperty_id_id_unique").on(t.copropertyId, t.id),
    uniqueIndex("agent_mandates_active_agent_unique")
      .on(t.agentId, t.copropertyId)
      .where(sql`${t.status} = 'active'`),
    check("agent_mandates_status_check", sql`${t.status} in ('active', 'suspended', 'revoked')`),
    check("agent_mandates_value_limit_check", sql`${t.valueLimitMinor} >= 0`),
    check("agent_mandates_approved_text_ref_check", sql`char_length(${t.approvedTextRef}) between 1 and 128`),
    copropertyIsolation("agent_mandates_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// One agent run under a mandate. ended_at is set only in terminal states, and every terminal state has it. Transitions
// are enforced by trigger ai_runs_guard_update (table ai_run_transition_allowed, same map as RUN_TRANSITIONS).
export const aiRuns = pgTable(
  "ai_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    mandateId: uuid("mandate_id").notNull(),
    agentId: uuid("agent_id").notNull(),
    moduleCode: text("module_code").notNull(),
    status: text("status").notNull().default("queued"),
    // micro-USD (1e-6 USD), not COP: the provider bill is in USD.
    costMicroUsd: bigint("cost_micro_usd", { mode: "number" }).notNull().default(0),
    idempotencyKey: text("idempotency_key").notNull(),
    purposeCode: text("purpose_code").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("ai_runs_coproperty_id_id_unique").on(t.copropertyId, t.id),
    unique("ai_runs_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    foreignKey({
      name: "ai_runs_mandate_fk",
      columns: [t.copropertyId, t.mandateId],
      foreignColumns: [agentMandates.copropertyId, agentMandates.id],
    }).onDelete("restrict"),
    check("ai_runs_module_code_check", sql`${t.moduleCode} ~ '^[a-z][a-z_]{1,39}$'`),
    check(
      "ai_runs_status_check",
      sql`${t.status} in ('queued', 'running', 'awaiting_approval', 'paused', 'completed', 'failed', 'cancelled', 'killed')`,
    ),
    check("ai_runs_cost_check", sql`${t.costMicroUsd} >= 0`),
    check("ai_runs_purpose_check", sql`${t.purposeCode} ~ '^[a-z][a-z_]{1,63}$'`),
    check("ai_runs_idempotency_check", sql`char_length(${t.idempotencyKey}) between 8 and 128`),
    check(
      "ai_runs_ended_only_terminal_check",
      sql`${t.endedAt} is null or ${t.status} in ('completed', 'failed', 'cancelled', 'killed')`,
    ),
    check(
      "ai_runs_terminal_has_ended_check",
      sql`${t.status} not in ('completed', 'failed', 'cancelled', 'killed') or ${t.endedAt} is not null`,
    ),
    copropertyIsolation("ai_runs_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Record of each tool call, chained by hash. seq = 1 is the genesis link: prev_hash is NULL there and set afterwards
// (CHECK tool_calls_genesis_check). hash covers ai_run_id, seq, tool_id, risk_class, input_hash, output_hash, prev_hash.
// Append-only: the app role has SELECT and INSERT; triggers reject UPDATE, DELETE and TRUNCATE (event_store, 0004).
export const toolCalls = pgTable(
  "tool_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    aiRunId: uuid("ai_run_id").notNull(),
    seq: integer("seq").notNull(),
    toolId: text("tool_id").notNull(),
    riskClass: text("risk_class").notNull(),
    inputHash: text("input_hash").notNull(),
    outputHash: text("output_hash").notNull(),
    prevHash: text("prev_hash"),
    hash: text("hash").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "tool_calls_ai_run_fk",
      columns: [t.copropertyId, t.aiRunId],
      foreignColumns: [aiRuns.copropertyId, aiRuns.id],
    }).onDelete("restrict"),
    unique("tool_calls_coproperty_id_id_unique").on(t.copropertyId, t.id),
    unique("tool_calls_run_seq_unique").on(t.aiRunId, t.seq),
    unique("tool_calls_run_idempotency_unique").on(t.aiRunId, t.idempotencyKey),
    check("tool_calls_seq_check", sql`${t.seq} >= 1`),
    check("tool_calls_genesis_check", sql`(${t.seq} = 1) = (${t.prevHash} is null)`),
    check("tool_calls_risk_class_check", sql`${t.riskClass} in ('read', 'draft', 'write', 'escalate')`),
    check("tool_calls_tool_id_check", sql`char_length(${t.toolId}) between 1 and 80 and ${t.toolId} ~ '^[a-z][a-z0-9_.]*$'`),
    check("tool_calls_input_hash_check", sql`${t.inputHash} ~ '^[0-9a-f]{64}$'`),
    check("tool_calls_output_hash_check", sql`${t.outputHash} ~ '^[0-9a-f]{64}$'`),
    check("tool_calls_prev_hash_check", sql`${t.prevHash} is null or ${t.prevHash} ~ '^[0-9a-f]{64}$'`),
    check("tool_calls_hash_check", sql`${t.hash} ~ '^[0-9a-f]{64}$'`),
    check("tool_calls_idempotency_check", sql`char_length(${t.idempotencyKey}) between 8 and 128`),
    copropertyIsolation("tool_calls_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Human approval. purpose 'tool_call': a risky ToolCall of a run; 'kill_switch_release': releases one kill switch (no run,
// no tool call, no agent). Starts pending; trigger approval_requests_guard allows only pending -> approved | rejected |
// expired, and the decided row is immutable. Decided (approved/rejected) iff decided_by_user_id is set, and the decider
// is never the owner (segregation). consumed_by_tool_call_id is the one-time use of an approved tool_call request.
export const approvalRequests = pgTable(
  "approval_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    purpose: text("purpose").notNull().default("tool_call"),
    aiRunId: uuid("ai_run_id"),
    toolCallId: uuid("tool_call_id"),
    requestedByAgentId: uuid("requested_by_agent_id"),
    // Lazy reference: kill_switch is declared below. Default FK name (approval_requests_kill_switch_id_kill_switch_id_fk).
    killSwitchId: uuid("kill_switch_id").references((): PgColumn => killSwitch.id, { onDelete: "restrict" }),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    reasonCode: text("reason_code").notNull(),
    status: text("status").notNull().default("pending"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    decidedByUserId: text("decided_by_user_id").references(() => user.id, { onDelete: "restrict" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    consumedByToolCallId: uuid("consumed_by_tool_call_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "approval_requests_ai_run_fk",
      columns: [t.copropertyId, t.aiRunId],
      foreignColumns: [aiRuns.copropertyId, aiRuns.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "approval_requests_tool_call_fk",
      columns: [t.copropertyId, t.toolCallId],
      foreignColumns: [toolCalls.copropertyId, toolCalls.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "approval_requests_consumed_by_fk",
      columns: [t.copropertyId, t.consumedByToolCallId],
      foreignColumns: [toolCalls.copropertyId, toolCalls.id],
    }).onDelete("restrict"),
    unique("approval_requests_coproperty_id_id_unique").on(t.copropertyId, t.id),
    unique("approval_requests_tool_call_unique").on(t.copropertyId, t.toolCallId),
    uniqueIndex("approval_requests_consumed_unique")
      .on(t.copropertyId, t.consumedByToolCallId)
      .where(sql`${t.consumedByToolCallId} is not null`),
    check("approval_requests_purpose_check", sql`${t.purpose} in ('tool_call', 'kill_switch_release')`),
    check(
      "approval_requests_shape_check",
      sql`(${t.purpose} = 'tool_call' and ${t.aiRunId} is not null and ${t.toolCallId} is not null
          and ${t.requestedByAgentId} is not null and ${t.killSwitchId} is null)
        or (${t.purpose} = 'kill_switch_release' and ${t.aiRunId} is null and ${t.toolCallId} is null
          and ${t.requestedByAgentId} is null and ${t.killSwitchId} is not null and ${t.consumedByToolCallId} is null)`,
    ),
    check("approval_requests_reason_code_check", sql`${t.reasonCode} ~ '^[a-z][a-z0-9_]{2,63}$'`),
    check("approval_requests_status_check", sql`${t.status} in ('pending', 'approved', 'rejected', 'expired')`),
    check(
      "approval_requests_decided_by_check",
      sql`(${t.decidedByUserId} is not null) = (${t.status} in ('approved', 'rejected'))`,
    ),
    check(
      "approval_requests_decided_at_check",
      sql`(${t.decidedAt} is not null) = (${t.decidedByUserId} is not null)`,
    ),
    check(
      "approval_requests_segregation_check",
      sql`${t.decidedByUserId} is null or ${t.decidedByUserId} <> ${t.ownerUserId}`,
    ),
    check(
      "approval_requests_consumed_check",
      sql`${t.consumedByToolCallId} is null or ${t.status} = 'approved'`,
    ),
    copropertyIsolation("approval_requests_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Kill switch. Vocabulary: state 'active' (M53 "on") or 'released' (M53 "off"). Scope is global (coproperty_id null),
// tenant, module or agent. Only active -> released is allowed (trigger kill_switch_guard), and it needs an approved
// ApprovalRequest of the same coproperty (composite FK). Global rows are readable by every tenant and written only by
// the gestiaph_platform role; a global switch cannot be released yet (see the migration header).
export const killSwitch = pgTable(
  "kill_switch",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    scope: text("scope").notNull(),
    copropertyId: uuid("coproperty_id").references(() => coproperties.id, { onDelete: "restrict" }),
    moduleCode: text("module_code"),
    agentId: uuid("agent_id"),
    state: text("state").notNull().default("active"),
    reasonCode: text("reason_code").notNull(),
    activatedBy: text("activated_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    activatedAt: timestamp("activated_at", { withTimezone: true }).defaultNow().notNull(),
    releasedBy: text("released_by").references(() => user.id, { onDelete: "restrict" }),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    releaseApprovalRequestId: uuid("release_approval_request_id"),
  },
  (t) => [
    foreignKey({
      name: "kill_switch_release_approval_fk",
      columns: [t.copropertyId, t.releaseApprovalRequestId],
      foreignColumns: [approvalRequests.copropertyId, approvalRequests.id],
    }).onDelete("restrict"),
    uniqueIndex("kill_switch_release_approval_unique")
      .on(t.releaseApprovalRequestId)
      .where(sql`${t.releaseApprovalRequestId} is not null`),
    uniqueIndex("kill_switch_active_target_unique")
      .on(
        t.scope,
        sql`coalesce(${t.copropertyId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
        sql`coalesce(${t.moduleCode}, '')`,
        sql`coalesce(${t.agentId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      )
      .where(sql`${t.state} = 'active'`),
    check("kill_switch_scope_check", sql`${t.scope} in ('global', 'tenant', 'module', 'agent')`),
    check("kill_switch_state_check", sql`${t.state} in ('active', 'released')`),
    check(
      "kill_switch_target_check",
      sql`(${t.scope} = 'global' and ${t.copropertyId} is null and ${t.moduleCode} is null and ${t.agentId} is null)
        or (${t.scope} = 'tenant' and ${t.copropertyId} is not null and ${t.moduleCode} is null and ${t.agentId} is null)
        or (${t.scope} = 'module' and ${t.copropertyId} is not null and ${t.moduleCode} is not null and ${t.agentId} is null)
        or (${t.scope} = 'agent' and ${t.copropertyId} is not null and ${t.moduleCode} is null and ${t.agentId} is not null)`,
    ),
    check("kill_switch_module_code_check", sql`${t.moduleCode} is null or ${t.moduleCode} ~ '^[a-z][a-z_]{1,39}$'`),
    check("kill_switch_reason_check", sql`${t.reasonCode} ~ '^[a-z][a-z0-9_]{2,63}$'`),
    check(
      "kill_switch_release_check",
      sql`(${t.state} = 'active' and ${t.releasedAt} is null and ${t.releasedBy} is null and ${t.releaseApprovalRequestId} is null)
        or (${t.state} = 'released' and ${t.copropertyId} is not null and ${t.releasedAt} is not null
            and ${t.releasedBy} is not null and ${t.releaseApprovalRequestId} is not null)`,
    ),
    pgPolicy("kill_switch_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
    pgPolicy("kill_switch_global_read", {
      as: "permissive",
      for: "select",
      to: "public",
      using: sql`${t.scope} = 'global'`,
    }),
    pgPolicy("kill_switch_platform_write", {
      as: "permissive",
      for: "all",
      to: "gestiaph_platform",
      using: sql`${t.scope} = 'global'`,
      withCheck: sql`${t.scope} = 'global'`,
    }),
  ],
).enableRLS();

// Audit of the global kill switch (no tenant): written only by gestiaph_platform, append-only (migration 0093).
export const killSwitchAudit = pgTable(
  "kill_switch_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    killSwitchId: uuid("kill_switch_id")
      .notNull()
      .references(() => killSwitch.id, { onDelete: "restrict" }),
    scope: text("scope").notNull(),
    action: text("action").notNull(),
    operatorUserId: text("operator_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    reasonCode: text("reason_code").notNull(),
    runsKilled: integer("runs_killed").notNull(),
    approvalsExpired: integer("approvals_expired").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("kill_switch_audit_scope_check", sql`${t.scope} = 'global'`),
    check("kill_switch_audit_action_check", sql`${t.action} = 'engaged'`),
    check("kill_switch_audit_reason_check", sql`${t.reasonCode} ~ '^[a-z][a-z0-9_]{2,63}$'`),
    check("kill_switch_audit_counts_check", sql`${t.runsKilled} >= 0 and ${t.approvalsExpired} >= 0`),
    pgPolicy("kill_switch_audit_platform", {
      as: "permissive",
      for: "all",
      to: "gestiaph_platform",
      using: sql`true`,
      withCheck: sql`true`,
    }),
  ],
).enableRLS();

