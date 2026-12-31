import {
  bigint,
  boolean,
  char,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  numeric,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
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

/** Raw bytes (ciphertext, HMAC blind index, wrapped keys). Used by the M3 visitor document columns. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

/** Tenant isolation by coproperty_id (ADR-001, rule C #634: TO gestiaph_app, never public). Same predicate for read and write. */
const copropertyIsolation = (name: string, column: PgColumn) =>
  pgPolicy(name, {
    as: "permissive",
    for: "all",
    to: "gestiaph_app",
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
      sql`${t.role} in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance', 'platform_sales', 'support_break_glass')`,
    ),
    pgPolicy("platform_role_grant_self_select", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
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
      to: "gestiaph_app",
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
    // RF-149 (#421): real personal-data intake switch. Default false (a new tenant starts blocked);
    // only the owner connection flips it after the legal opinion, together with the env opt-in.
    realPersonalDataEnabled: boolean("real_personal_data_enabled").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("coproperties_management_company_id_idx").on(t.managementCompanyId),
    pgPolicy("coproperties_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.id} = ${currentCoproperty}`,
      withCheck: sql`${t.id} = ${currentCoproperty}`,
    }),
    // Platform operators read every coproperty (support, directory). Permissive: OR-ed with tenant isolation.
    pgPolicy("coproperties_platform_operator_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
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
    // Target of the composite FK from staff_members: a staff member can only be linked to a login that is a member of the same coproperty.
    unique("memberships_coproperty_user_unique").on(t.copropertyId, t.userId),
    check(
      "memberships_roles_check",
      sql`cardinality(${t.roles}) >= 1 AND ${t.roles} <@ ARRAY['platform_operator','director','admin_ph','accountant','presidente_consejo','consejero','tesorero_consejo','secretario_consejo','revisor_fiscal','porteria','staff','residente','copropietario']::text[]`,
    ),
    index("memberships_coproperty_id_idx").on(t.copropertyId),
    // RF-164 (migration 0144): management_company_id had no index behind its FK cascade.
    index("memberships_management_company_idx").on(t.managementCompanyId),
    // A user may always read their own memberships (needed to resolve tenant before a tenant context exists).
    pgPolicy("memberships_self_select", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${t.userId} = ${currentUser}`,
    }),
    pgPolicy("memberships_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
    // Migration 0085. RESTRICTIVE and for gestiaph_app only: a membership may name a management company only while that
    // company holds an ACTIVE coproperty_management link to the coproperty. The link is written by the owner connection
    // alone (0084), so no application session can grant itself a management-company scope. Raw table names: the
    // coproperty_management table is declared further down this file.
    pgPolicy("memberships_active_link_insert", {
      as: "restrictive",
      for: "insert",
      to: "gestiaph_app",
      withCheck: sql`exists (select 1 from "coproperty_management" as cm where cm.coproperty_id = "memberships"."coproperty_id" and cm.management_company_id = "memberships"."management_company_id" and cm.status = 'ACTIVE' and cm.ended_at is null)`,
    }),
    pgPolicy("memberships_active_link_update", {
      as: "restrictive",
      for: "update",
      to: "gestiaph_app",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`exists (select 1 from "coproperty_management" as cm where cm.coproperty_id = "memberships"."coproperty_id" and cm.management_company_id = "memberships"."management_company_id" and cm.status = 'ACTIVE' and cm.ended_at is null)`,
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
    // The legacy unit_type now points at the unit_kind catalog instead of a fixed CHECK list, so new kinds need no code change.
    foreignKey({
      name: "unit_type_kind_fk",
      columns: [t.unitType],
      foreignColumns: [unitKinds.code],
    }),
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
    // RF-164 (migration 0144): the space-node FK had no index behind the cascade/restrict checks.
    index("unit_coproperty_node_idx").on(t.copropertyId, t.nodeId),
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
    // RF-164/RF-166 (migration 0144): user-leading index for the user FK cascade, and a membership FK so a
    // consent row can only name a member of its own coproperty.
    index("recording_consent_user_coproperty_idx").on(t.userId, t.copropertyId),
    foreignKey({
      name: "recording_consent_user_member_fk",
      columns: [t.userId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("cascade"),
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
 * Walkie channel members (M65 slice 10, DECIDIDO-CEO 2026-12-11 revogável): a staff user may join a channel's token only
 * when a row exists here, or when they hold a channel manager role (admin_ph). Managed by admin_ph; rows never leave
 * their coproperty (RLS). `user_id` is the Better Auth user id, as in the event store actor.
 */
export const walkieChannelMembers = pgTable(
  "walkie_channel_member",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => walkieChannels.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull(),
    addedBy: text("added_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("walkie_channel_member_unique").on(t.channelId, t.userId),
    copropertyIsolation("walkie_channel_member_tenant_isolation", t.copropertyId),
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
    // RF-164/RF-166 (migration 0144): raised_by had no index behind the user cascade; the composite FK binds
    // the raiser to a membership of the same coproperty (panic alerts are raised by members, alert-handlers).
    index("security_alert_raised_by_coproperty_idx").on(t.raisedByUserId, t.copropertyId),
    foreignKey({
      name: "security_alert_raised_by_member_fk",
      columns: [t.raisedByUserId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("cascade"),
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
    // RF-179 (#451): fingerprint uniqueness is scoped per copropiedad, never global.
    uniqueIndex("edge_device_coproperty_cert_fingerprint_uq").on(t.copropertyId, t.certFingerprint),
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
    // RF-164 (migration 0144): device/camera cascades (and SET NULL on camera) had no index on either FK.
    index("edge_event_device_coproperty_idx").on(t.deviceId, t.copropertyId),
    index("edge_event_camera_coproperty_idx").on(t.cameraId, t.copropertyId),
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
 * Pre-tenant announcements from edge appliances (ADR-031, M71 §1.2). An appliance that has no tenant yet cannot be
 * found through edge_device under FORCE RLS, so its one-time pairing code lives here, with the tenant link
 * (`bound_coproperty_id`) filled only when an admin claims it. Rows hold only hashes (code and poll token). Access is
 * by hash only; nothing lists this table. The policy (migration 0129, QA F-10) admits exactly three paths: a tenant
 * reading its own bound rows, a caller presenting the code hash (claim) and a caller presenting the poll token hash
 * (appliance status). Without one of those settings no row is visible (fail closed, rule C: TO gestiaph_app).
 */
export const edgeAnnounces = pgTable(
  "edge_announce",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceKey: uuid("device_key").notNull(),
    codeHash: text("code_hash").notNull(),
    pollTokenHash: text("poll_token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    boundCopropertyId: uuid("bound_coproperty_id").references(() => coproperties.id, { onDelete: "set null" }),
    deviceId: uuid("device_id").references(() => edgeDevices.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("edge_announce_code_hash_uq").on(t.codeHash),
    uniqueIndex("edge_announce_poll_token_hash_uq").on(t.pollTokenHash),
    index("edge_announce_expires_idx").on(t.expiresAt),
    pgPolicy("edge_announce_app_access", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.boundCopropertyId} = ${currentCoproperty}
        or ${t.codeHash} = nullif(current_setting('app.edge_announce_code_hash', true), '')
        or ${t.pollTokenHash} = nullif(current_setting('app.edge_announce_poll_token_hash', true), '')`,
      withCheck: sql`${t.boundCopropertyId} is null or ${t.boundCopropertyId} = ${currentCoproperty}`,
    }),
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
    // RF-164 (migration 0144): the tenant predicate and the coproperty cascade need a coproperty-leading index;
    // the unique above leads with user_id. The composite FK also binds the subscription to a membership (RF-166).
    index("push_subscription_coproperty_user_idx").on(t.copropertyId, t.userId),
    foreignKey({
      name: "push_subscription_user_member_fk",
      columns: [t.userId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("cascade"),
    copropertyIsolation("push_subscription_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const unitMemberships = pgTable(
  "unit_membership",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    unitId: uuid("unit_id").notNull(),
    personId: uuid("person_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    // RF-164 (migration 0144): the person FK cascade had no person-leading index.
    index("unit_membership_person_coproperty_idx").on(t.personId, t.copropertyId),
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    value: numeric("value", { precision: 10, scale: 6 }).notNull(),
  },
  (t) => [
    index("coefficient_value_unit_id_idx").on(t.unitId),
    // RF-164 (migration 0144): no index led with coproperty_id, so the tenant predicate and the coproperty
    // cascade seq-scanned; coefficient reads filter by version under the same tenant predicate.
    index("coefficient_value_coproperty_version_idx").on(t.copropertyId, t.versionId),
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
    // RF-164 (migration 0144): the partial index above cannot serve ended links (the tenant-read predicate or
    // the coproperty cascade); this full index leads with coproperty_id.
    index("coproperty_management_coproperty_company_idx").on(t.copropertyId, t.managementCompanyId),
    pgPolicy("coproperty_management_tenant_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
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
      to: "gestiaph_app",
      using: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
      withCheck: sql`${t.managementCompanyId} = ${currentManagementCompany}`,
    }),
    // The coproperty may end its own link. WITH CHECK keeps the row on its own coproperty.
    pgPolicy("coproperty_management_coproperty_update", {
      as: "permissive",
      for: "update",
      to: "gestiaph_app",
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

// Single retention policy per category (RF-027 #314, migration 0152): legal basis, period, trigger,
// action and legal hold in one global configuration row per (country, category). period_months NULL
// means "never purge" (fail-closed); a period requires a legal basis and a real action. Written only
// by the owner connection (migrations/seed/ops after the legal opinion); gestiaph_app reads SELECT.
// The purge itself anonymises/crypto-shreds and appends `purge.executed` — never DELETEs a row
// (compliance/retention.ts decides, compliance/retention-store.ts executes).
export const retentionPolicy = pgTable(
  "retention_policy",
  {
    countryCode: char("country_code", { length: 2 }).notNull(),
    category: text("category").notNull(),
    legalBasisRef: text("legal_basis_ref"),
    periodMonths: integer("period_months"),
    triggerKind: text("trigger_kind").notNull().default("record_age"),
    action: text("action").notNull().default("none"),
    legalHold: boolean("legal_hold").notNull().default(false),
    purgeEnabled: boolean("purge_enabled").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.countryCode, t.category] }),
    check(
      "retention_policy_category_check",
      sql`${t.category} in ('access_auth_log','security_audit','visitor_log','staff_member')`,
    ),
    check("retention_policy_period_check", sql`${t.periodMonths} is null or ${t.periodMonths} >= 1`),
    check(
      "retention_policy_basis_check",
      sql`${t.periodMonths} is null or (${t.legalBasisRef} is not null and char_length(btrim(${t.legalBasisRef})) > 0)`,
    ),
    check(
      "retention_policy_trigger_check",
      sql`${t.triggerKind} in ('record_age','checkout_age','manual_review')`,
    ),
    check("retention_policy_action_check", sql`${t.action} in ('anonymize','crypto_shred','none')`),
    check(
      "retention_policy_action_period_check",
      sql`${t.periodMonths} is null or ${t.action} <> 'none'`,
    ),
    // Global reference data, no tenant rows: every tenant reads the same policy. SELECT-only grant
    // in migration 0152; the USING (true) shape is allow-listed in tenant/rls-inventory.test.ts.
    pgPolicy("retention_policy_app_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`true`,
    }),
  ],
).enableRLS();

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
    // RF-175 (migration 0145): the tenant outbox relay fetches and marks on its own login (gestiaph_relay,
    // RELAY_DATABASE_URL), never as gestiaph_app, through the event_store_relay_select /
    // event_store_relay_update policies with the same GUC tenant predicate as copropertyIsolation. Those
    // two policies live only in the migration SQL, not here: the queue guard admits only gestiaph_app /
    // gestiaph_owner in schema.ts pgPolicy declarations, so the Rule C exception for the relay login
    // follows the platform-relay precedent (migration 0133), whose policies are likewise migration-only.
    // The column grant UPDATE(published_at) plus the event_store_immutable trigger limit the mark to
    // exactly one published_at NULL -> NOT NULL transition per row.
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
    // RF-164 (migration 0144): management_company_id had no index behind its FK cascade.
    index("membership_invitation_management_company_idx").on(t.managementCompanyId),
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
    // RF-114 (migration 0148): the offboarding definer app_expire_pending_invitations sets
    // app.offboard_management_company_id and may expire the pending invitations of one management
    // company across its copropeties; without the GUC nobody matches and nothing is admitted.
    pgPolicy("membership_invitation_offboarding_update", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.managementCompanyId}::text = nullif(current_setting('app.offboard_management_company_id', true), '')`,
      withCheck: sql`${t.managementCompanyId}::text = nullif(current_setting('app.offboard_management_company_id', true), '')`,
    }),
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
    /** Structured context of the action (M43: openers and reason). An object or null; never amounts or references. */
    details: jsonb("details"),
    // Set only by the retention purge (migration 0152), which anonymises user_id/ip_address/details in
    // the same UPDATE. The row itself is never deleted (append-only guard).
    purgedAt: timestamp("purged_at", { withTimezone: true }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("access_audit_log_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    check(
      "access_audit_log_action_check",
      sql`${t.action} in ('coproperty.switch','invitation.create','invitation.accept','vendor.invitation.create','vendor.bid.submit','vendor.bid.open_request','vendor.bid.open','vendor.bid.open_refused','vendor.bid.unseal_failed','vendor.bid.open_request_cancelled','vendor.bid.commitment_divergence')`,
    ),
    check("access_audit_log_details_check", sql`${t.details} is null or jsonb_typeof(${t.details}) = 'object'`),
    copropertyIsolation("access_audit_log_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M34-1 audit trail (migration 0109): append-only, chained per coproperty, each row authenticated with an
// HMAC computed by the API (modules/compliance/audit-log.ts); the database holds no key. Triggers, grants and
// the chain functions live in the migration SQL. Policies are SELECT/INSERT only (rule C: TO gestiaph_app):
// no UPDATE/DELETE policy exists, and the append-only trigger refuses them for every role.
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    seq: bigint("seq", { mode: "number" }).notNull(),
    actorType: text("actor_type").notNull(),
    /** Identifier only, never a name, document or contact. Null for system events. */
    actorId: text("actor_id"),
    action: text("action").notNull(),
    entityRef: text("entity_ref").notNull(),
    payloadRef: text("payload_ref"),
    payloadHash: char("payload_hash", { length: 64 }),
    prevHash: char("prev_hash", { length: 64 }).notNull(),
    rowHash: char("row_hash", { length: 64 }).notNull(),
    /** Key identifier that signed this row (CISO #633 condition 1). Sentinel "00000000" for legacy rows. */
    keyId: char("key_id", { length: 8 }).notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    unique("audit_log_chain_unique").on(t.copropertyId, t.seq),
    index("audit_log_coproperty_occurred_idx").on(t.copropertyId, t.occurredAt),
    index("audit_log_action_occurred_idx").on(t.action, t.occurredAt),
    index("audit_log_key_id_idx").on(t.copropertyId, t.keyId),
    check("audit_log_seq_check", sql`${t.seq} >= 1`),
    check("audit_log_actor_type_check", sql`${t.actorType} in ('user', 'agent', 'system')`),
    check(
      "audit_log_actor_id_check",
      sql`${t.actorId} is null or (length(${t.actorId}) between 1 and 128)`,
    ),
    check(
      "audit_log_action_check",
      sql`${t.action} ~ '^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*)+$' AND length(${t.action}) <= 120`,
    ),
    check("audit_log_entity_ref_check", sql`length(${t.entityRef}) between 1 and 200`),
    check(
      "audit_log_payload_ref_check",
      sql`${t.payloadRef} is null or length(${t.payloadRef}) between 1 and 200`,
    ),
    check(
      "audit_log_payload_pair_check",
      sql`(${t.payloadRef} is null) = (${t.payloadHash} is null)`,
    ),
    check(
      "audit_log_payload_hash_check",
      sql`${t.payloadHash} is null or ${t.payloadHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check("audit_log_prev_hash_check", sql`${t.prevHash} ~ '^[0-9a-f]{64}$'`),
    check("audit_log_row_hash_check", sql`${t.rowHash} ~ '^[0-9a-f]{64}$'`),
    check("audit_log_key_id_check", sql`${t.keyId} ~ '^[0-9a-f]{8}$'`),
    pgPolicy("audit_log_tenant_select", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
    pgPolicy("audit_log_tenant_insert", {
      as: "permissive",
      for: "insert",
      to: "gestiaph_app",
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
  ],
).enableRLS();

// Chain head per coproperty: last seq and last row_hash. Its row lock serializes appends (migration 0109).
export const auditLogHead = pgTable(
  "audit_log_head",
  {
    copropertyId: uuid("coproperty_id")
      .primaryKey()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    lastSeq: bigint("last_seq", { mode: "number" }).notNull().default(0),
    lastHash: char("last_hash", { length: 64 })
      .notNull()
      .default("0000000000000000000000000000000000000000000000000000000000000000"),
    /** Key identifier of the head row (CISO #633 condition 1). Sentinel "00000000" for legacy heads. */
    lastKeyId: char("last_key_id", { length: 8 }).notNull(),
  },
  (t) => [
    check("audit_log_head_last_seq_check", sql`${t.lastSeq} >= 0`),
    check("audit_log_head_last_hash_check", sql`${t.lastHash} ~ '^[0-9a-f]{64}$'`),
    check("audit_log_head_last_key_id_check", sql`${t.lastKeyId} ~ '^[0-9a-f]{8}$'`),
    copropertyIsolation("audit_log_head_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M36 approval flow (spec §5 `approval_flow`). The physical name stays `approval`: M16/M51 (documents), M23, M26, M53
// and M36 query it, and the per-act consumption tables store `approval_id`, so a rename would touch all those modules
// without functional gain (ADR-005 amendment, 2026-12-14; the vendor portal's `bid_opening_approvals` is unaffected).
// It carries the flow metadata (mode, order, quorum rule) now; `approval_record` holds the decision and `approval_vote` the votes.
// votes_cast is not stored: it is the count of approval_vote rows, so the counter and the votes cannot disagree.
// Ids keep the fixture format (`appr-001`) and are unique per coproperty (same as the operations tables).
// No FK on coproperty_id: the dev tenant store is the source of truth for copropertyId in dev auth.
export const approval = pgTable(
  "approval",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    amountMinor: bigint("amount_minor", { mode: "number" }),
    quorum: text("quorum").notNull(),
    votesRequired: integer("votes_required").notNull(),
    status: text("status").notNull().default("pending"),
    moduleRef: text("module_ref").notNull(),
    // RN-1 / T-1: SINGLE, DUAL, TRIPLE, BOARD_ALL, BOARD_MAJORITY, BOARD_QUORUM. Persisted, not only validated.
    mode: text("mode").notNull().default("DUAL"),
    // RN-3: sequential, parallel, hybrid (`order` is a SQL keyword, so the column is `signature_order`).
    signatureOrder: text("signature_order").notNull().default("sequential"),
    // Rule set of the mode (BOARD_MAJORITY ratio, BOARD_QUORUM source). Null means the mode's default rule.
    quorumRule: jsonb("quorum_rule"),
    currencyCode: char("currency_code", { length: 3 }).notNull().default("COP"),
    createdBy: text("created_by"),
    // Set together with a non-pending status by the vote that closes the flow.
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    // The act this approval authorizes (M36 RN-1, single-use consumption). Null for approvals created before subjects.
    subjectType: text("subject_type"),
    subjectId: text("subject_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("approval_quorum_check", sql`${t.quorum} in ('double', 'triple', 'plenary')`),
    check(
      "approval_subject_pair_check",
      sql`(${t.subjectType} is null) = (${t.subjectId} is null)`,
    ),
    check("approval_votes_required_check", sql`${t.votesRequired} > 0`),
    check("approval_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    check("approval_module_ref_check", sql`${t.moduleRef} in ('M36', 'M32', 'M10', 'M53')`),
    check("approval_amount_check", sql`${t.amountMinor} is null or ${t.amountMinor} >= 0`),
    check(
      "approval_mode_check",
      sql`${t.mode} in ('SINGLE', 'DUAL', 'TRIPLE', 'BOARD_ALL', 'BOARD_MAJORITY', 'BOARD_QUORUM')`,
    ),
    check("approval_signature_order_check", sql`${t.signatureOrder} in ('sequential', 'parallel', 'hybrid')`),
    check("approval_currency_code_check", sql`${t.currencyCode} ~ '^[A-Z]{3}$'`),
    // decided_at is only allowed on a closed approval. Not the reverse: legacy fixtures insert a
    // closed status without a decision timestamp (the migration backfills the record, not the flow).
    check("approval_decided_check", sql`${t.decidedAt} is null or ${t.status} <> 'pending'`),
    copropertyIsolation("approval_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// One vote per (approval, voter). The composite FK ties a vote to an approval of the same coproperty.
// `vote` is persisted (approve/reject/abstain); person_id is the spec identity when the session id is a UUID,
// and ip_hash is the SHA-256 of the client IP (never the IP itself).
export const approvalVote = pgTable(
  "approval_vote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    approvalId: text("approval_id").notNull(),
    voterUserId: text("voter_user_id").notNull(),
    vote: text("vote").notNull().default("approve"),
    personId: uuid("person_id"),
    ipHash: char("ip_hash", { length: 64 }),
    votedAt: timestamp("voted_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("approval_vote_approval_voter_unique").on(t.copropertyId, t.approvalId, t.voterUserId),
    uniqueIndex("approval_vote_approval_person_unique")
      .on(t.copropertyId, t.approvalId, t.personId)
      .where(sql`${t.personId} is not null`),
    check("approval_vote_vote_check", sql`${t.vote} in ('approve', 'reject', 'abstain')`),
    check("approval_vote_ip_hash_check", sql`${t.ipHash} is null or ${t.ipHash} ~ '^[0-9a-f]{64}$'`),
    foreignKey({
      columns: [t.copropertyId, t.approvalId],
      foreignColumns: [approval.copropertyId, approval.id],
      name: "approval_vote_approval_fk",
    }).onDelete("restrict"),
    copropertyIsolation("approval_vote_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Single-use consumption (M36 RN-1, CEO 2026-12-10): an approved approval is consumed exactly once, by the act it
// authorizes, in the SAME transaction as that act. UNIQUE(coproperty_id, approval_id) is the guard against a second
// consumer; the composite FK keeps the approval in the same copropiedad. Written only by consumeApproval.
export const approvalConsumption = pgTable(
  "approval_consumption",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    approvalId: text("approval_id").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    consumedBy: text("consumed_by").notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("approval_consumption_approval_unique").on(t.copropertyId, t.approvalId),
    foreignKey({
      columns: [t.copropertyId, t.approvalId],
      foreignColumns: [approval.copropertyId, approval.id],
      name: "approval_consumption_approval_fk",
    }).onDelete("restrict"),
    copropertyIsolation("approval_consumption_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M36 §5 `approval_record`: the decision of one flow (pending, approved, rejected), one row per approval. Kept apart
// from `approval` so the flow can be read without its outcome and the outcome is written once, when the vote closes it.
export const approvalRecord = pgTable(
  "approval_record",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    approvalId: text("approval_id").notNull(),
    status: text("status").notNull().default("pending"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("approval_record_approval_unique").on(t.copropertyId, t.approvalId),
    foreignKey({
      columns: [t.copropertyId, t.approvalId],
      foreignColumns: [approval.copropertyId, approval.id],
      name: "approval_record_approval_fk",
    }).onDelete("restrict"),
    check("approval_record_status_check", sql`${t.status} in ('pending', 'approved', 'rejected')`),
    check("approval_record_decided_check", sql`(${t.status} = 'pending') = (${t.decidedAt} is null)`),
    copropertyIsolation("approval_record_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M36 §5 `approval_request` (RN-8): the agent's exception request (ADR-019), a separate entity from the human vote.
// Ids are text per coproperty (fixture format `ar-42`), as in `approval`.
export const approvalRequest = pgTable(
  "approval_request",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    requestedByAgentId: text("requested_by_agent_id"),
    ownerPersonId: text("owner_person_id").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: text("subject_id").notNull(),
    mode: text("mode").notNull().default("DUAL"),
    signatureOrder: text("signature_order").notNull().default("sequential"),
    reason: text("reason"),
    status: text("status").notNull().default("pending"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    index("approval_request_owner_status_idx").on(t.ownerPersonId, t.status),
    check("approval_request_owner_check", sql`length(btrim(${t.ownerPersonId})) > 0`),
    check("approval_request_subject_type_check", sql`${t.subjectType} ~ '^[a-z][a-z_]*$'`),
    check("approval_request_subject_id_check", sql`length(btrim(${t.subjectId})) > 0`),
    check(
      "approval_request_mode_check",
      sql`${t.mode} in ('SINGLE', 'DUAL', 'TRIPLE', 'BOARD_ALL', 'BOARD_MAJORITY', 'BOARD_QUORUM')`,
    ),
    check("approval_request_signature_order_check", sql`${t.signatureOrder} in ('sequential', 'parallel', 'hybrid')`),
    check("approval_request_status_check", sql`${t.status} in ('pending', 'approved', 'rejected', 'expired')`),
    copropertyIsolation("approval_request_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- M36 signature envelope (#540, #541, #542) -------------------------------------------------
// sign_envelope is the signature act; sign_signer holds the ordered signers (one turn per order index in
// sequential/hybrid, all at once in parallel, RN-3) and the OTP state (hash only, never the code, RN-6);
// sign_evidence is the sealed package (hashes only, RN-11). Every table carries coproperty_id, FORCE RLS and
// a policy TO gestiaph_app (rule C). The OTP hash is an HMAC keyed by a server secret: a stored hash cannot be
// replayed elsewhere and a six-digit code cannot be brute-forced offline from it.

export const SIGN_ENVELOPE_STATUSES = [
  "draft",
  "sent",
  "partially_signed",
  "completed",
  "declined",
  "expired",
  "voided",
] as const;

export const signEnvelope = pgTable(
  "sign_envelope",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    // The approval this envelope backs, when it exists (RN-1). Composite FK below keeps it in the same coproperty.
    approvalId: text("approval_id"),
    // The document being signed (M16/M10/M32 id). Nullable and not an FK: M36 is generic over document modules.
    documentId: uuid("document_id"),
    // SHA-256 of the original document. The bytes never enter the database (RN-5, RN-11).
    documentSha256: char("document_sha256", { length: 64 }).notNull(),
    status: text("status").notNull().default("draft"),
    // RN-3: sequential, parallel, hybrid (`order` is a SQL keyword, so the column is `signature_order`).
    signatureOrder: text("signature_order").notNull().default("sequential"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdBy: text("created_by").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    declineReason: text("decline_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("sign_envelope_coproperty_id_unique").on(t.copropertyId, t.id),
    index("sign_envelope_status_idx").on(t.copropertyId, t.status),
    check(
      "sign_envelope_status_check",
      sql`${t.status} in ('draft','sent','partially_signed','completed','declined','expired','voided')`,
    ),
    check("sign_envelope_signature_order_check", sql`${t.signatureOrder} in ('sequential','parallel','hybrid')`),
    check("sign_envelope_document_sha_check", sql`${t.documentSha256} ~ '^[0-9a-f]{64}$'`),
    check("sign_envelope_expiry_check", sql`${t.expiresAt} > ${t.createdAt}`),
    // declined_at and reason only on a declined envelope; completed_at only on a completed one.
    check("sign_envelope_declined_check", sql`(${t.status} = 'declined') = (${t.declinedAt} is not null)`),
    check("sign_envelope_completed_check", sql`(${t.status} = 'completed') = (${t.completedAt} is not null)`),
    foreignKey({
      columns: [t.copropertyId, t.approvalId],
      foreignColumns: [approval.copropertyId, approval.id],
      name: "sign_envelope_approval_fk",
    }).onDelete("restrict"),
    copropertyIsolation("sign_envelope_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// One row per signer. person_id is the person/user identity (text, like approval_request.owner_person_id:
// no FK to "user", the history outlives accounts). otp_hash is the HMAC of the code; the code is never stored.
export const signSigner = pgTable(
  "sign_signer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    envelopeId: uuid("envelope_id").notNull(),
    personId: text("person_id").notNull(),
    orderIndex: integer("order_index").notNull(),
    status: text("status").notNull().default("pending"),
    otpHash: char("otp_hash", { length: 64 }),
    otpExpiresAt: timestamp("otp_expires_at", { withTimezone: true }),
    otpUsedAt: timestamp("otp_used_at", { withTimezone: true }),
    otpAttempts: integer("otp_attempts").notNull().default(0),
    signedAt: timestamp("signed_at", { withTimezone: true }),
    declinedAt: timestamp("declined_at", { withTimezone: true }),
    // Evidence of the signature: hashes of IP and user agent, never the values (RN-11).
    ipHash: char("ip_hash", { length: 64 }),
    userAgentHash: char("user_agent_hash", { length: 64 }),
    signatureKind: text("signature_kind"),
    signatureRef: text("signature_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("sign_signer_envelope_person_unique").on(t.copropertyId, t.envelopeId, t.personId),
    index("sign_signer_envelope_order_idx").on(t.copropertyId, t.envelopeId, t.orderIndex),
    check("sign_signer_person_check", sql`length(btrim(${t.personId})) > 0`),
    check("sign_signer_order_check", sql`${t.orderIndex} >= 1`),
    check("sign_signer_status_check", sql`${t.status} in ('pending','signed','declined')`),
    check("sign_signer_otp_hash_check", sql`${t.otpHash} is null or ${t.otpHash} ~ '^[0-9a-f]{64}$'`),
    check("sign_signer_ip_hash_check", sql`${t.ipHash} is null or ${t.ipHash} ~ '^[0-9a-f]{64}$'`),
    check("sign_signer_ua_hash_check", sql`${t.userAgentHash} is null or ${t.userAgentHash} ~ '^[0-9a-f]{64}$'`),
    check("sign_signer_attempts_check", sql`${t.otpAttempts} >= 0`),
    check(
      "sign_signer_signature_kind_check",
      sql`${t.signatureKind} is null or ${t.signatureKind} in ('drawn','typed','image')`,
    ),
    check("sign_signer_signed_check", sql`(${t.status} = 'signed') = (${t.signedAt} is not null)`),
    check("sign_signer_declined_check", sql`(${t.status} = 'declined') = (${t.declinedAt} is not null)`),
    check("sign_signer_otp_used_check", sql`${t.otpUsedAt} is null or ${t.otpHash} is not null`),
    foreignKey({
      columns: [t.copropertyId, t.envelopeId],
      foreignColumns: [signEnvelope.copropertyId, signEnvelope.id],
      name: "sign_signer_envelope_fk",
    }).onDelete("restrict"),
    copropertyIsolation("sign_signer_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Sealed evidence of a completed envelope: one row per envelope, hashes only, append-only for the app role
// (SELECT and INSERT grants, no UPDATE/DELETE). Built by the completion act, never edited afterwards.
export const signEvidence = pgTable(
  "sign_evidence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    envelopeId: uuid("envelope_id").notNull(),
    originalPdfSha256: char("original_pdf_sha256", { length: 64 }).notNull(),
    sealedPdfSha256: char("sealed_pdf_sha256", { length: 64 }).notNull(),
    sealedAt: timestamp("sealed_at", { withTimezone: true }).defaultNow().notNull(),
    evidenceObjectRef: text("evidence_object_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("sign_evidence_envelope_unique").on(t.copropertyId, t.envelopeId),
    check("sign_evidence_original_sha_check", sql`${t.originalPdfSha256} ~ '^[0-9a-f]{64}$'`),
    check("sign_evidence_sealed_sha_check", sql`${t.sealedPdfSha256} ~ '^[0-9a-f]{64}$'`),
    foreignKey({
      columns: [t.copropertyId, t.envelopeId],
      foreignColumns: [signEnvelope.copropertyId, signEnvelope.id],
      name: "sign_evidence_envelope_fk",
    }).onDelete("restrict"),
    copropertyIsolation("sign_evidence_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- Operaciones (M5, M7, M11, M21): fixture arrays moved to Postgres --------------------------
// Text ids keep the fixture format (`pqrs-001`, `area-bbq`). Primary key (coproperty_id, id): the same
// id may exist in two coproperties. Generated ids are random (`pqrs-<12 hex>`, migration 0144, RF-167):
// the old global sequences let one tenant infer how many rows other tenants were creating from the gap
// between its own ids. The per-coproperty radicado_number remains the human reference for a PQRS case.

export const obligation = pgTable(
  "obligation",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    id: text("id").notNull().default(sql`'pqrs-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)`),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    // Per-coproperty radicado (#n), assigned by the API under an advisory lock; never reused (migration 0018).
    radicadoNumber: integer("radicado_number").notNull(),
    subject: text("subject").notNull(),
    typeCode: text("type_code").notNull(),
    routedTo: text("routed_to").notNull(),
    status: text("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // Snapshots at radicado time (migration 0085). Provisional deadline values: see pqrs-policy.ts.
    // User ids have no FK (dev-auth users are not in "user"; the history outlives accounts), as in approval_vote.
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    responseDaysBusiness: integer("response_days_business").notNull(),
    dueAt: date("due_at", { mode: "string" }),
    requesterUserId: text("requester_user_id"),
    unitId: uuid("unit_id"),
    assigneeUserId: text("assignee_user_id"),
    answerText: text("answer_text"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    answeredByUserId: text("answered_by_user_id"),
    escalationTarget: text("escalation_target"),
    escalatedAt: timestamp("escalated_at", { withTimezone: true }),
    escalatedByUserId: text("escalated_by_user_id"),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    unique("pqrs_coproperty_radicado_unique").on(t.copropertyId, t.radicadoNumber),
    check("pqrs_radicado_number_check", sql`${t.radicadoNumber} > 0`),
    check("pqrs_routed_to_check", sql`${t.routedTo} in ('M5', 'M11', 'M21', 'M25', 'M33')`),
    check("pqrs_status_check", sql`${t.status} in ('open', 'in_progress', 'closed')`),
    check("pqrs_response_days_business_check", sql`${t.responseDaysBusiness} >= 1`),
    check(
      "pqrs_answer_text_check",
      sql`${t.answerText} is null or char_length(${t.answerText}) between 1 and 10000`,
    ),
    check(
      "pqrs_answer_consistency_check",
      sql`(${t.answerText} is null) = (${t.answeredAt} is null) and (${t.answeredAt} is null) = (${t.answeredByUserId} is null)`,
    ),
    check(
      "pqrs_escalation_target_check",
      sql`${t.escalationTarget} is null or ${t.escalationTarget} in ('M11', 'M21', 'M25', 'M33')`,
    ),
    check(
      "pqrs_escalation_consistency_check",
      sql`(${t.escalationTarget} is null) = (${t.escalatedAt} is null) and (${t.escalatedAt} is null) = (${t.escalatedByUserId} is null)`,
    ),
    foreignKey({
      name: "pqrs_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    // RF-166 (migration 0144): only the operational assignee gets a membership FK (assignPqrs already
    // requires a staff/admin_ph member). requester/answered_by/escalated_by stay FK-free snapshots: the
    // audit history must outlive the membership, as the comment above records.
    foreignKey({
      name: "pqrs_assignee_member_fk",
      columns: [t.assigneeUserId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("restrict"),
    index("pqrs_coproperty_requester_idx").on(t.copropertyId, t.requesterUserId),
    copropertyIsolation("pqrs_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const commonArea = pgTable(
  "common_area",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    id: text("id").notNull().default(sql`'res-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)`),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    areaId: text("area_id").notNull(),
    // Migration 0065: uuid with composite FK to unit. Null only for legacy rows kept in legacyUnitRef.
    unitId: uuid("unit_id"),
    legacyUnitRef: text("legacy_unit_ref"),
    // Migration 0065: who booked it (RN-6). Plain text, no FK to user.
    bookedByUserId: text("booked_by_user_id"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    guestCount: integer("guest_count").notNull(),
    status: text("status").notNull(),
    // Migration 0130: RN-6 on-behalf motivo (es-CO), persisted for the holder and the audit trail.
    motivo: text("motivo"),
    // Migration 0143 (#868): set only by the retention purge, which clears motivo in the same UPDATE.
    // Null means the text is either live or never existed (own booking).
    motivoPurgedAt: timestamp("motivo_purged_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "reservation_area_fk",
      columns: [t.copropertyId, t.areaId],
      foreignColumns: [commonArea.copropertyId, commonArea.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "reservation_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }),
    index("reservation_unit_idx").on(t.copropertyId, t.unitId),
    // RF-164: reservation_area_idx exists in the database since migration 0013; modeled here (0144) so the
    // snapshot and the database agree. The area FK prefix is (coproperty_id, area_id).
    index("reservation_area_idx").on(t.copropertyId, t.areaId),
    check("reservation_range_check", sql`${t.startsAt} < ${t.endsAt}`),
    check(
      "reservation_status_check",
      sql`${t.status} in ('pending', 'confirmed', 'rejected', 'cancelled')`,
    ),
    check(
      "reservation_motivo_check",
      sql`${t.motivo} is null or char_length(${t.motivo}) between 1 and 500`,
    ),
    check(
      "reservation_motivo_purge_check",
      sql`${t.motivoPurgedAt} is null or ${t.motivo} is null`,
    ),
    index("reservation_motivo_purge_idx")
      .on(t.copropertyId, t.endsAt)
      .where(sql`${t.motivo} is not null`),
    // Migration 0055 adds reservation_no_overlap (EXCLUDE USING gist on coproperty_id, area_id and
    // tstzrange(starts_at, ends_at) WHERE status in pending/confirmed). drizzle-kit cannot express EXCLUDE, so it is not modelled here.
    copropertyIsolation("reservation_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * M7 RN-7 blackout windows (migration 0130, spec M7 §5): an admin maintenance block blocks any
 * overlapping reservation at create and confirm. Tenant table: RLS is FORCE and the only policy is
 * TO gestiaph_app on coproperty_id. Since migration 0141 (#867), an active M11 work order with an
 * area window writes its own source='work_order' row here, linked by work_task_id (one per task);
 * the link check keeps admin rows unlinked and work-order rows always linked.
 */
export const reservationBlackout = pgTable(
  "reservation_blackout",
  {
    id: uuid("id").defaultRandom().notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    areaId: text("area_id").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    reason: text("reason"),
    source: text("source").notNull().default("admin"),
    createdByUserId: text("created_by_user_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // Migration 0141 (#867): the M11 task that owns a source='work_order' row; null for admin rows.
    workTaskId: text("work_task_id"),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "reservation_blackout_area_fk",
      columns: [t.copropertyId, t.areaId],
      foreignColumns: [commonArea.copropertyId, commonArea.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "reservation_blackout_work_task_fk",
      columns: [t.copropertyId, t.workTaskId],
      foreignColumns: [workTask.copropertyId, workTask.id],
    }).onDelete("cascade"),
    index("reservation_blackout_area_idx").on(t.copropertyId, t.areaId, t.startsAt),
    uniqueIndex("reservation_blackout_work_task_unique")
      .on(t.copropertyId, t.workTaskId)
      .where(sql`${t.workTaskId} is not null`),
    check("reservation_blackout_range_check", sql`${t.startsAt} < ${t.endsAt}`),
    check("reservation_blackout_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    check(
      "reservation_blackout_reason_check",
      sql`${t.reason} is null or char_length(${t.reason}) between 1 and 500`,
    ),
    check("reservation_blackout_source_check", sql`${t.source} in ('admin', 'work_order')`),
    check(
      "reservation_blackout_source_link_check",
      sql`(${t.source} = 'admin' and ${t.workTaskId} is null) or (${t.source} = 'work_order' and ${t.workTaskId} is not null)`,
    ),
    copropertyIsolation("reservation_blackout_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const workTask = pgTable(
  "work_task",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    status: text("status").notNull(),
    priority: text("priority").notNull(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    // Migration 0030. Staff may update only the tasks assigned to it (CEO decision 2026-12-10).
    assigneeUserId: text("assignee_user_id"),
    // Migration 0105. The case that created the task (D-3); null for every other source.
    pqrsId: text("pqrs_id"),
    // Migration 0141 (#867): the common area and window this order blocks for M7 (RN-7). The triple is
    // atomic (work_task_area_window_check): all null means the order blocks no reservation.
    areaId: text("area_id"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "work_task_area_fk",
      columns: [t.copropertyId, t.areaId],
      foreignColumns: [commonArea.copropertyId, commonArea.id],
    }).onDelete("restrict"),
    check(
      "work_task_area_window_check",
      sql`(${t.areaId} is null and ${t.startsAt} is null and ${t.endsAt} is null) or (${t.areaId} is not null and ${t.startsAt} is not null and ${t.endsAt} is not null and ${t.startsAt} < ${t.endsAt})`,
    ),
    check(
      "work_task_status_check",
      sql`${t.status} in ('todo', 'in_progress', 'in_review', 'done', 'blocked')`,
    ),
    check("work_task_priority_check", sql`${t.priority} in ('routine', 'high', 'emergency')`),
    check(
      "work_task_source_type_check",
      sql`${t.sourceType} in ('manual', 'pqrs', 'mqtt', 'inspection', 'preventive_plan')`,
    ),
    foreignKey({
      name: "work_task_pqrs_fk",
      columns: [t.copropertyId, t.pqrsId],
      foreignColumns: [pqrs.copropertyId, pqrs.id],
    }).onDelete("restrict"),
    // RF-166 (migration 0144): an assignee must be a member of this coproperty. The store already validates
    // it (selectMembership); the FK is the database backstop. Restrict: a membership with open assignments
    // cannot be removed from under them. Null assignee passes (MATCH SIMPLE).
    foreignKey({
      name: "work_task_assignee_member_fk",
      columns: [t.assigneeUserId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("restrict"),
    check("work_task_pqrs_link_check", sql`${t.pqrsId} is null or ${t.sourceType} = 'pqrs'`),
    uniqueIndex("work_task_pqrs_unique")
      .on(t.copropertyId, t.pqrsId)
      .where(sql`${t.pqrsId} is not null`),
    copropertyIsolation("work_task_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const securityIncident = pgTable(
  "security_incident",
  {
    id: text("id").notNull().default(sql`'inc-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)`),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    tier: text("tier").notNull(),
    subject: text("subject").notNull(),
    status: text("status").notNull(),
    priority: text("priority"),
    requesterUserId: text("requester_user_id"),
    assigneeUserId: text("assignee_user_id"),
    openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
    firstResponseDueAt: timestamp("first_response_due_at", { withTimezone: true }),
    resolutionDueAt: timestamp("resolution_due_at", { withTimezone: true }),
    firstRespondedAt: timestamp("first_responded_at", { withTimezone: true }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    check("sac_ticket_tier_check", sql`${t.tier} in ('L0', 'L1', 'L2')`),
    check(
      "sac_ticket_status_check",
      sql`${t.status} in ('nuevo', 'en_proceso', 'pendiente_cliente', 'escalado', 'resuelto', 'cerrado')`,
    ),
    check("sac_ticket_priority_check", sql`${t.priority} is null or ${t.priority} in ('P0', 'P1', 'P2', 'P3')`),
    // RF-166 (migration 0144): the assignee must be a member of this coproperty; assignSacTicket validates
    // it in the store and this FK is the database backstop. requester_user_id stays FK-free on purpose: it
    // is the historical snapshot of who opened the ticket, as in pqrs/audit trails.
    foreignKey({
      name: "sac_ticket_assignee_member_fk",
      columns: [t.assigneeUserId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("restrict"),
    copropertyIsolation("sac_ticket_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const visitorLog = pgTable(
  "visitor_log",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    // Null only after the retention purge (purged_at set). See migration 0124.
    visitorName: text("visitor_name"),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull(),
    checkedOutAt: timestamp("checked_out_at", { withTimezone: true }),
    clientEventId: uuid("client_event_id"),
    documentType: text("document_type"),
    // Document number sealed with AES-256-GCM (AAD: coproperty_id | id | document_number). Never clear text.
    documentNumberEnc: bytea("document_number_enc"),
    documentNumberKeyVersion: integer("document_number_key_version"),
    documentNumberKeyId: text("document_number_key_id"),
    documentBlindIndex: bytea("document_blind_index"),
    purgedAt: timestamp("purged_at", { withTimezone: true }),
    // [DECIDIDO-CEO 2026-12-10, revogavel] Unit that receives the walk-in (migration 0124, composite FK). Null before 0124.
    unitId: uuid("unit_id"),
    // Short destination note typed at the desk (1 to 80 characters, migration 0124). Cleared by the purge.
    destination: text("destination"),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    unique("visitor_log_client_event_unique").on(t.copropertyId, t.clientEventId),
    foreignKey({
      name: "visitor_log_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    check(
      "visitor_log_destination_check",
      sql`${t.destination} is null or char_length(${t.destination}) between 1 and 80`,
    ),
    check(
      "visitor_log_key_id_check",
      sql`${t.documentNumberKeyId} is null or ${t.documentNumberKeyId} ~ '^[0-9a-f]{16}$'`,
    ),
    check(
      "visitor_log_name_check",
      sql`${t.visitorName} is not null or ${t.purgedAt} is not null`,
    ),
    check(
      "visitor_log_purge_check",
      sql`${t.purgedAt} is null or (${t.visitorName} is null and ${t.documentType} is null and ${t.documentNumberEnc} is null and ${t.documentBlindIndex} is null and ${t.documentNumberKeyId} is null and ${t.destination} is null)`,
    ),
    check(
      "visitor_log_checkout_check",
      sql`${t.checkedOutAt} is null or ${t.checkedOutAt} >= ${t.checkedInAt}`,
    ),
    check(
      "visitor_log_document_type_check",
      sql`${t.documentType} is null or ${t.documentType} in ('CC')`,
    ),
    check(
      "visitor_log_document_pair_check",
      sql`(${t.documentNumberEnc} is null) = (${t.documentBlindIndex} is null) and (${t.documentNumberEnc} is null) = (${t.documentNumberKeyVersion} is null) and (${t.documentNumberEnc} is null) = (${t.documentType} is null) and (${t.documentNumberEnc} is null) = (${t.documentNumberKeyId} is null)`,
    ),
    index("visitor_log_blind_index_idx").on(t.copropertyId, t.documentBlindIndex).where(sql`${t.documentBlindIndex} is not null`),
    index("visitor_log_checkout_idx").on(t.copropertyId, t.checkedOutAt),
    copropertyIsolation("visitor_log_tenant_isolation", t.copropertyId),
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
    // M52 (aditivo): vínculo opcional com o membro de equipe. Nulo = contato externo, como antes.
    staffMemberId: uuid("staff_member_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("oncall_contact_order_unique").on(t.copropertyId, t.escalationOrder),
    // Composta: o membro vinculado precisa ser da mesma copropiedad. MATCH SIMPLE: com staff_member_id nulo, não checa.
    foreignKey({
      name: "oncall_contact_staff_member_fk",
      columns: [t.copropertyId, t.staffMemberId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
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
    // RF-164/RF-166 (migration 0144): user_id had no index and no membership bond; a credential may only be
    // issued to a member of its own coproperty (the service already writes the caller's own id).
    index("wifi_credential_user_coproperty_idx").on(t.userId, t.copropertyId),
    foreignKey({
      name: "wifi_credential_user_member_fk",
      columns: [t.userId, t.copropertyId],
      foreignColumns: [memberships.userId, memberships.copropertyId],
    }).onDelete("restrict"),
    check("wifi_credential_status_check", sql`${t.status} in ('active', 'revoked')`),
    check("wifi_credential_username_check", sql`${t.username} ~ '^[a-z0-9._-]{3,32}$'`),
    check("wifi_credential_hash_check", sql`char_length(${t.passwordHash}) between 20 and 200`),
    copropertyIsolation("wifi_credential_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- M11 work task history (migration 0105) -------------------------------------------------------
// Append-only: the trigger refuses UPDATE and DELETE for every role. Written in the same transaction as the
// task change, by store.ts only (createTaskFromPqrs, changeWorkTaskStatus).
export const workTaskEvent = pgTable(
  "work_task_event",
  {
    seq: bigint("seq", { mode: "bigint" }).generatedAlwaysAsIdentity().primaryKey(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    workTaskId: text("work_task_id").notNull(),
    eventType: text("event_type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    fromAssigneeUserId: text("from_assignee_user_id"),
    toAssigneeUserId: text("to_assignee_user_id"),
    actorUserId: text("actor_user_id").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "work_task_event_task_fk",
      columns: [t.copropertyId, t.workTaskId],
      foreignColumns: [workTask.copropertyId, workTask.id],
    }).onDelete("restrict"),
    check("work_task_event_type_check", sql`${t.eventType} in ('created', 'status_changed')`),
    check(
      "work_task_event_to_status_check",
      sql`${t.toStatus} in ('todo', 'in_progress', 'in_review', 'done', 'blocked')`,
    ),
    check(
      "work_task_event_from_status_check",
      sql`${t.fromStatus} is null or ${t.fromStatus} in ('todo', 'in_progress', 'in_review', 'done', 'blocked')`,
    ),
    copropertyIsolation("work_task_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M43 Portal del proveedor (docs/specs/modulos/M43-portal-proveedor.md §5). Migration 0092_vendor_portal.sql.
// Money is always amount_minor (bigint, minor units) plus currency (ISO 4217, default COP). Never numeric.

/**
 * Global vendor identity (RN-8): a verified account separate from `memberships`. No coproperty_id, because a vendor
 * is not a member of any coproperty; its permission is per bid. RLS: a vendor reads and writes only its own row.
 */
export const vendorAccounts = pgTable(
  "vendor_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authUserId: text("auth_user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    legalName: text("legal_name").notNull(),
    taxId: text("tax_id"),
    countryCode: char("country_code", { length: 2 }).notNull(),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    pgPolicy("vendor_accounts_self", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.authUserId} = ${currentUser}`,
      withCheck: sql`${t.authUserId} = ${currentUser}`,
    }),
  ],
).enableRLS();

/**
 * Convocatoria por enlace (RN-1, D-4). Only the SHA-256 of the token is stored. The public lookup by token runs with
 * app.vendor_invitation_token_hash set (transaction-local), the same pattern as membership_invitation (migration 0020).
 */
export const vendorInvitations = pgTable(
  "vendor_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    scopeTitle: text("scope_title").notNull(),
    closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    contactEmail: text("contact_email"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    countryCode: char("country_code", { length: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("vendor_invitation_token_hash_unique").on(t.tokenHash),
    unique("vendor_invitation_id_coproperty_uq").on(t.id, t.copropertyId),
    index("vendor_invitation_coproperty_expires_idx").on(t.copropertyId, t.expiresAt),
    copropertyIsolation("vendor_invitation_tenant_isolation", t.copropertyId),
    pgPolicy("vendor_invitation_token_lookup", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${t.tokenHash} = nullif(current_setting('app.vendor_invitation_token_hash', true), '')`,
    }),
  ],
).enableRLS();

/**
 * Sobre cerrado (RN-2). The sealed payload (AES-256-GCM, vendor-bid-seal.ts) is invisible to every tenant role until a
 * bid_openings row exists for the bid: the restrictive SELECT policy below hides the whole row before opening. The amount
 * and the document reference are not stored here at all; they are revealed into bid_openings at countersignature.
 * Bids are append-only for the app role: no UPDATE or DELETE grant.
 */
export const vendorBids = pgTable(
  "vendor_bids",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    invitationId: uuid("invitation_id").notNull(),
    vendorAccountId: uuid("vendor_account_id").references(() => vendorAccounts.id, { onDelete: "set null" }),
    /** AES-256-GCM ciphertext of {amount_minor, currency, document_ref} (procurement/vendor-bid-seal.ts). No clear amount. */
    sealedPayloadEnc: text("sealed_payload_enc").notNull(),
    /** Master key version the payload was sealed with (rotation, CISO M3 §2). */
    keyVersion: integer("key_version").notNull(),
    /**
     * HMAC-SHA256 (hex, 64 chars) over the canonical JSON of {amount_minor, bid_id, coproperty_id, currency,
     * document_ref}, keyed by HKDF of the seal master (vendor-bid-commitment.ts). Checked inside
     * vendor_open_bid_countersigned (CISO P1a). The app role has no SELECT on this column (migration 0092), so a
     * countersigner cannot copy it. It reveals nothing without the master key.
     */
    bidCommitment: text("bid_commitment").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
    countryCode: char("country_code", { length: 2 }).notNull(),
  },
  (t) => [
    unique("vendor_bids_invitation_unique").on(t.invitationId),
    unique("vendor_bids_id_coproperty_uq").on(t.id, t.copropertyId),
    // Per invitation (spec M43 §5): a key is only ever unique within the one link that carries it.
    unique("vendor_bids_idempotency_unique").on(t.invitationId, t.idempotencyKey),
    index("vendor_bids_coproperty_invitation_idx").on(t.copropertyId, t.invitationId),
    check("vendor_bids_key_version_check", sql`${t.keyVersion} >= 1`),
    check("vendor_bids_sealed_format_check", sql`${t.sealedPayloadEnc} like 'v1:%'`),
    check("vendor_bids_commitment_format_check", sql`${t.bidCommitment} ~ '^[0-9a-f]{64}$'`),
    foreignKey({
      columns: [t.invitationId, t.copropertyId],
      foreignColumns: [vendorInvitations.id, vendorInvitations.copropertyId],
      name: "vendor_bids_invitation_same_coproperty_fk",
    }).onDelete("restrict"),
    copropertyIsolation("vendor_bids_tenant_isolation", t.copropertyId),
    // A bid is hidden until it is opened, except to the countersigner whose pending approval proves it (the proof is the
    // approval row, checked by vendor_bid_countersignable; no app.* setting). See migration 0092 and the M43 spec, RN-4.
    pgPolicy("vendor_bids_hidden_until_opened", {
      as: "restrictive",
      for: "select",
      to: "gestiaph_app",
      using: sql`exists (select 1 from "bid_openings" as o where o.bid_id = "vendor_bids"."id") or "vendor_bid_countersignable"("vendor_bids"."coproperty_id", "vendor_bids"."id", (select i."closes_at" from "vendor_invitations" as i where i."id" = "vendor_bids"."invitation_id"))`,
    }),
  ],
).enableRLS();

/**
 * Apertura en dupla (RN-4, D-3): two distinct consejo roles and two distinct users open one bid. Append-only.
 */
export const bidOpenings = pgTable(
  "bid_openings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    bidId: uuid("bid_id").notNull(),
    openedByRoleA: text("opened_by_role_a").notNull(),
    openedByRoleB: text("opened_by_role_b").notNull(),
    openedByUserIdA: text("opened_by_user_id_a")
      .notNull()
      .references(() => user.id),
    openedByUserIdB: text("opened_by_user_id_b")
      .notNull()
      .references(() => user.id),
    openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
    /** Revealed at countersignature, in the same transaction, from the sealed payload. Later reads need no key. */
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    documentRef: text("document_ref").notNull(),
    /**
     * The commitment verified by vendor_open_bid_countersigned (= vendor_bids.bid_commitment), stored with the opening (CEO
     * condition 1). The integrity audit recomputes it with the app's key over the values above (vendor-bid-integrity.ts).
     * gestiaph_app has no SELECT on this column: only the owner reads it.
     */
    commitment: text("commitment").notNull(),
  },
  (t) => [
    unique("bid_openings_bid_unique").on(t.bidId),
    check("bid_openings_commitment_format_check", sql`${t.commitment} ~ '^[0-9a-f]{64}$'`),
    check("bid_openings_amount_check", sql`${t.amountMinor} >= 0`),
    check("bid_openings_currency_check", sql`${t.currency} ~ '^[A-Z]{3}$'`),
    check(
      "bid_openings_roles_check",
      sql`${t.openedByRoleA} in ('presidente_consejo', 'secretario_consejo') and ${t.openedByRoleB} in ('presidente_consejo', 'secretario_consejo') and ${t.openedByRoleA} <> ${t.openedByRoleB}`,
    ),
    check("bid_openings_users_check", sql`${t.openedByUserIdA} <> ${t.openedByUserIdB}`),
    foreignKey({
      columns: [t.bidId, t.copropertyId],
      foreignColumns: [vendorBids.id, vendorBids.copropertyId],
      name: "bid_openings_bid_same_coproperty_fk",
    }).onDelete("restrict"),
    copropertyIsolation("bid_openings_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Coproperties with at least one opening (CISO review item 3; migration 0092). The integrity job enumerates through
 * vendor_bid_integrity_coproperties(), which reads only this table. An AFTER INSERT trigger on bid_openings keeps it.
 * Ids only. The policy is keyed on current_user (the owner), never on a setting, and the app role has no grant.
 */
export const bidOpeningIndex = pgTable(
  "bid_opening_index",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("bid_opening_index_coproperty_unique").on(t.copropertyId),
    pgPolicy("bid_opening_index_owner_only", {
      as: "permissive",
      for: "all",
      to: "gestiaph_owner",
      using: sql`current_user = 'gestiaph_owner'`,
      withCheck: sql`current_user = 'gestiaph_owner'`,
    }),
  ],
).enableRLS();

/**
 * Persistent record of the daily integrity job's divergences (CISO review item 2; vendor-bid-integrity-job.ts). One row per
 * divergent opening, ids only. Written by the owner inside the coproperty scope; gestiaph_app has no grant.
 */
export const vendorBidIntegrityAlerts = pgTable(
  "vendor_bid_integrity_alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    job: text("job").notNull(),
    bidId: uuid("bid_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("vendor_bid_integrity_alerts_coproperty_created_idx").on(t.copropertyId, t.createdAt),
    copropertyIsolation("vendor_bid_integrity_alerts_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Pending opening approval (spec M43 §6, D-12). The first consejo member (opener A) requests the opening; the other
 * consejo member, in his own session, countersigns it and the opening is completed in the same transaction. Holds the
 * requester's user id and role and the request's Idempotency-Key. Expires 24 h after the request. A row is deleted when
 * it is countersigned or replaced once expired; it is never updated. No amount is stored here: a sealed bid stays
 * sealed until bid_openings exists.
 */
export const bidOpeningApprovals = pgTable(
  "bid_opening_approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    bidId: uuid("bid_id").notNull(),
    openerUserId: text("opener_user_id")
      .notNull()
      .references(() => user.id),
    openerRole: text("opener_role").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    unique("bid_opening_approvals_bid_unique").on(t.bidId),
    check(
      "bid_opening_approvals_role_check",
      sql`${t.openerRole} in ('presidente_consejo', 'secretario_consejo')`,
    ),
    check("bid_opening_approvals_expiry_check", sql`${t.expiresAt} > ${t.requestedAt}`),
    foreignKey({
      columns: [t.bidId, t.copropertyId],
      foreignColumns: [vendorBids.id, vendorBids.copropertyId],
      name: "bid_opening_approvals_bid_same_coproperty_fk",
    }).onDelete("restrict"),
    copropertyIsolation("bid_opening_approvals_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Key-check value per bid-seal master version (spec M43 §5, CISO M3 §2). One row per version, written at the first boot
 * that sees the version and compared on every later boot (assertSealKeyring). The value is an HMAC of the master, not
 * the master: it identifies the key without revealing it. Global (no coproperty_id): the keys are not tenant data.
 */
export const vendorBidSealKeys = pgTable(
  "vendor_bid_seal_keys",
  {
    keyVersion: integer("key_version").primaryKey(),
    keyCheck: text("key_check").notNull(),
    registeredAt: timestamp("registered_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("vendor_bid_seal_keys_version_check", sql`${t.keyVersion} >= 1`),
    check("vendor_bid_seal_keys_check_format", sql`${t.keyCheck} ~ '^[0-9a-f]{32}$'`),
  ],
);

// M70 slice 2b (pre-prod): one NAS per row, bound to a coproperty. The FreeRADIUS API key is stored only as a scrypt
// hash (api_key_hash, format scrypt$<salt>$<hash>) with a random salt per NAS row; the plain key is never persisted and
// comparisons are constant-time. Documentation-only correction: matches the implementation in nas-crypto.ts. The RADIUS
// secret must be recoverable by the protocol, so it is stored encrypted with AES-256-GCM (radius_secret_enc), never in plain text.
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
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

// M10 Asambleas (spec docs/specs/modulos/M10-asambleas.md §5). Slice M10-1: assembly, agenda item and the
// vote identity. D-3 (CEO 2026-12-10): the vote belongs to the unit, so uniqueness is (item, unit), never
// (item, person): two owners of one unit cannot vote twice. person_id is the actor for the trail only.
// The remaining M10 tables (attendance, quorum check, result) land with their own slices.
export const assembly = pgTable(
  "assembly",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    type: text("type").notNull(),
    modality: text("modality").notNull(),
    status: text("status").notNull().default("scheduled"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    convenedAt: timestamp("convened_at", { withTimezone: true }).notNull(),
    // User ids carry no FK, same as approval_vote: the trail outlives accounts and dev-auth users are not rows of "user".
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // Parent key of the composite FKs in item and vote (one coproperty cannot reference another's assembly).
    unique("assembly_coproperty_id_id_unique").on(t.copropertyId, t.id),
    index("assembly_coproperty_scheduled_idx").on(t.copropertyId, t.scheduledAt),
    check("assembly_type_check", sql`${t.type} in ('ordinaria', 'extraordinaria')`),
    check("assembly_modality_check", sql`${t.modality} in ('presencial', 'virtual', 'hibrida')`),
    check(
      "assembly_status_check",
      sql`${t.status} in ('scheduled', 'live', 'quorum_check', 'suspended', 'voting', 'closed', 'acta_pending', 'completed')`,
    ),
    check("assembly_schedule_check", sql`${t.scheduledAt} >= ${t.convenedAt}`),
    copropertyIsolation("assembly_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const assemblyItem = pgTable(
  "assembly_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    assemblyId: uuid("assembly_id").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    voteType: text("vote_type").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("assembly_item_coproperty_id_id_unique").on(t.copropertyId, t.id),
    unique("assembly_item_position_unique").on(t.assemblyId, t.position),
    index("assembly_item_assembly_idx").on(t.copropertyId, t.assemblyId),
    check("assembly_item_position_check", sql`${t.position} >= 1`),
    check("assembly_item_title_check", sql`char_length(btrim(${t.title})) between 1 and 500`),
    check("assembly_item_vote_type_check", sql`${t.voteType} in ('simple', 'calificada', 'uninominal', 'lista')`),
    check("assembly_item_status_check", sql`${t.status} in ('pending', 'open', 'closed')`),
    foreignKey({
      name: "assembly_item_assembly_fk",
      columns: [t.copropertyId, t.assemblyId],
      foreignColumns: [assembly.copropertyId, assembly.id],
    }).onDelete("cascade"),
    copropertyIsolation("assembly_item_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const assemblyVote = pgTable(
  "assembly_vote",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    assemblyItemId: uuid("assembly_item_id").notNull(),
    unitId: uuid("unit_id").notNull(),
    personId: uuid("person_id").notNull(),
    choice: text("choice").notNull(),
    /** Snapshot at cast time (RN-12): a later M1 coefficient change never rewrites this vote. */
    coefficient: numeric("coefficient", { precision: 10, scale: 6 }).notNull(),
    coefficientVersionId: uuid("coefficient_version_id").notNull(),
    castAt: timestamp("cast_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // RN-11 / D-3: one vote per (item, unit). The person is the actor, not the identity of the vote.
    // The tenant key leads, so the uniqueness is scoped by coproperty like every FK of the table.
    unique("assembly_vote_item_unit_unique").on(t.copropertyId, t.assemblyItemId, t.unitId),
    index("assembly_vote_item_idx").on(t.copropertyId, t.assemblyItemId),
    check("assembly_vote_choice_check", sql`${t.choice} in ('yes', 'no', 'abstain', 'blank')`),
    check("assembly_vote_coefficient_check", sql`${t.coefficient} > 0 and ${t.coefficient} <= 1`),
    foreignKey({
      name: "assembly_vote_item_fk",
      columns: [t.copropertyId, t.assemblyItemId],
      foreignColumns: [assemblyItem.copropertyId, assemblyItem.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "assembly_vote_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    foreignKey({
      name: "assembly_vote_person_fk",
      columns: [t.personId, t.copropertyId],
      foreignColumns: [persons.id, persons.copropertyId],
    }).onDelete("restrict"),
    foreignKey({
      name: "assembly_vote_coefficient_version_fk",
      columns: [t.coefficientVersionId, t.copropertyId],
      foreignColumns: [coefficientVersions.id, coefficientVersions.copropertyId],
    }).onDelete("restrict"),
    copropertyIsolation("assembly_vote_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M52 staff core: teams and role catalog per coproperty.
// CEO decision 2026-12-10 (revocable): only employment = 'direct'; no agent, no management_company.
// The document number is encrypted (document_ciphertext, AES-256-GCM, see security/field-crypto.ts); the plaintext is never stored.
// Change events are named domain.entity.action.vN, e.g. staff.assignment.changed.v1 (event_store_type_check).
export const staffTeams = pgTable(
  "staff_teams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    teamCode: text("team_code").notNull(),
    nameEs: text("name_es"),
  },
  (t) => [
    unique("staff_team_code_unique").on(t.copropertyId, t.teamCode),
    check("staff_team_code_check", sql`${t.teamCode} in ('operativo', 'administrativo_conjunto')`),
    copropertyIsolation("staff_team_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const staffRoleCatalog = pgTable(
  "staff_role_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    roleCode: text("role_code").notNull(),
    teamCode: text("team_code").notNull(),
    nameEs: text("name_es"),
  },
  (t) => [
    unique("staff_role_catalog_role_unique").on(t.copropertyId, t.roleCode),
    // Referenced by staff_assignments so that an assignment's team always matches the role's team.
    unique("staff_role_catalog_role_team_unique").on(t.copropertyId, t.roleCode, t.teamCode),
    foreignKey({
      name: "staff_role_catalog_team_fk",
      columns: [t.copropertyId, t.teamCode],
      foreignColumns: [staffTeams.copropertyId, staffTeams.teamCode],
    }).onDelete("restrict"),
    copropertyIsolation("staff_role_catalog_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const staffMembers = pgTable(
  "staff_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    employment: text("employment").notNull().default("direct"),
    countryCode: char("country_code", { length: 2 }).notNull(),
    fullName: text("full_name").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    // Document (M52). Type and number are both present or both absent; the number is only in ciphertext.
    documentType: text("document_type"),
    documentCiphertext: text("document_ciphertext"),
    // HMAC of "coproperty|type|number" under the index key (STAFF_PII_INDEX_KEY): unique per coproperty, usable for
    // exact lookup, does not reveal the number. The mask is computed from the decrypted number, never stored.
    documentBlindIndex: text("document_blind_index"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // Target of the composite FKs from staff_assignments (tenant-consistent references).
    unique("staff_member_coproperty_id_unique").on(t.copropertyId, t.id),
    // CISO (M52): a linked login must hold an active membership in the same coproperty. A row in memberships is that membership.
    // NULL user_id is not checked (MATCH SIMPLE). No action: a membership cannot be removed while a staff member points to it.
    foreignKey({
      name: "staff_member_membership_fk",
      columns: [t.copropertyId, t.userId],
      foreignColumns: [memberships.copropertyId, memberships.userId],
    }).onDelete("no action"),
    check("staff_member_employment_check", sql`${t.employment} = 'direct'`),
    check(
      "staff_member_document_type_check",
      sql`${t.documentType} is null or ${t.documentType} in ('CC', 'CE', 'PA', 'NIT', 'PEP', 'PPT')`,
    ),
    check(
      "staff_member_document_consistency_check",
      sql`(${t.documentType} is null and ${t.documentCiphertext} is null and ${t.documentBlindIndex} is null)
        or (${t.documentType} is not null and ${t.documentCiphertext} is not null and ${t.documentBlindIndex} is not null)`,
    ),
    // One staff member per document per tenant.
    uniqueIndex("staff_member_document_uq").on(t.copropertyId, t.documentBlindIndex).where(sql`${t.documentBlindIndex} is not null`),
    // One staff record per login per tenant; closes the race that the service-level check leaves open.
    uniqueIndex("staff_member_user_uq").on(t.copropertyId, t.userId).where(sql`${t.userId} is not null`),
    check("staff_member_name_check", sql`char_length(btrim(${t.fullName})) between 1 and 200`),
    copropertyIsolation("staff_member_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const staffAssignments = pgTable(
  "staff_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    staffId: uuid("staff_id").notNull(),
    teamCode: text("team_code").notNull(),
    roleCode: text("role_code").notNull(),
    supervisorStaffId: uuid("supervisor_staff_id"),
    validFrom: date("valid_from").notNull(),
    validTo: date("valid_to"),
    status: text("status").notNull(),
  },
  (t) => [
    foreignKey({
      name: "staff_assignment_staff_fk",
      columns: [t.copropertyId, t.staffId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "staff_assignment_supervisor_fk",
      columns: [t.copropertyId, t.supervisorStaffId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "staff_assignment_role_fk",
      columns: [t.copropertyId, t.roleCode, t.teamCode],
      foreignColumns: [staffRoleCatalog.copropertyId, staffRoleCatalog.roleCode, staffRoleCatalog.teamCode],
    }).onDelete("restrict"),
    check(
      "staff_assignment_status_check",
      sql`${t.status} in ('active', 'suspended', 'revoked')`,
    ),
    check(
      "staff_assignment_dates_check",
      sql`${t.validTo} is null or ${t.validTo} >= ${t.validFrom}`,
    ),
    // At most one open assignment per staff member and role.
    uniqueIndex("staff_assignment_open_role_uq")
      .on(t.copropertyId, t.staffId, t.roleCode)
      .where(sql`${t.validTo} is null`),
    index("staff_assignment_coproperty_staff_valid_idx").on(t.copropertyId, t.staffId, t.validFrom),
    copropertyIsolation("staff_assignment_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Staff change log. APPEND-ONLY: the migration must grant only INSERT and SELECT
// (no UPDATE/DELETE/TRUNCATE) to the application role. No FK to staff_member: the log must survive
// member removal. before/after carry only the minimum necessary fields (no extra PII).
export const staffChangeLog = pgTable(
  "staff_change_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    staffId: uuid("staff_id").notNull(),
    action: text("action").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("staff_change_log_coproperty_staff_created_idx").on(t.copropertyId, t.staffId, t.createdAt),
    check(
      "staff_change_log_action_check",
      sql`${t.action} in ('create', 'assign', 'update_assignment', 'end_assignment')`,
    ),
    copropertyIsolation("staff_change_log_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export type StaffTeam = typeof staffTeams.$inferSelect;
export type StaffRoleCatalogEntry = typeof staffRoleCatalog.$inferSelect;
export type StaffMember = typeof staffMembers.$inferSelect;
export type StaffAssignment = typeof staffAssignments.$inferSelect;
export type StaffChangeLogEntry = typeof staffChangeLog.$inferSelect;
// M6 Comunicaciones PR 1: avisos sobre el event store (ADR-020). Layers per spec M6 §4 (patrocinio refused until a later PR).
// Idempotency-Key is unique per coproperty: a replay with the same key returns the stored row (spec M6 §6).
// RN-6: a crisis carries its approver separately from created_by (migration 0129, QA F-08): the creator never
// counts as the approval, and the API checks the approver is another member of the coproperty.
export const announcement = pgTable(
  "announcement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    layer: text("layer").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audience: jsonb("audience").notNull(),
    crisisCategory: text("crisis_category"),
    justification: text("justification"),
    approvedBy: text("approved_by"),
    createdBy: text("created_by").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).defaultNow().notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestFingerprint: text("request_fingerprint").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("announcement_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    index("announcement_coproperty_published_idx").on(t.copropertyId, t.publishedAt),
    check(
      "announcement_layer_check",
      sql`${t.layer} in ('informativo', 'urgente', 'crisis', 'asamblea', 'patrocinio')`,
    ),
    check("announcement_title_check", sql`char_length(${t.title}) between 1 and 160`),
    check("announcement_body_check", sql`char_length(${t.body}) between 1 and 4000`),
    check("announcement_audience_check", sql`jsonb_typeof(${t.audience}) = 'object'`),
    check(
      "announcement_crisis_check",
      sql`(${t.layer} = 'crisis') = (${t.crisisCategory} is not null) and (${t.crisisCategory} is null or ${t.crisisCategory} = 'physical_safety')`,
    ),
    check(
      "announcement_justification_check",
      sql`${t.layer} <> 'crisis' or char_length(${t.justification}) between 1 and 500`,
    ),
    check(
      "announcement_approver_check",
      sql`(${t.layer} = 'crisis' and ${t.approvedBy} is not null and char_length(${t.approvedBy}) between 1 and 128)
        or (${t.layer} <> 'crisis' and ${t.approvedBy} is null)`,
    ),
    copropertyIsolation("announcement_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Consumer idempotency (spec M6 §5): one row per (consumer, event) once a consumer has handled an event.
export const processedEvent = pgTable(
  "processed_event",
  {
    consumer: text("consumer").notNull(),
    eventId: uuid("event_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "processed_event_pk", columns: [t.consumer, t.eventId] }),
    copropertyIsolation("processed_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M6 communications platform (#559/#561/#563, spec M6 §5, ADR-020). Three tenant tables, each FORCE RLS by
// coproperty_id. notification_request is the notification intent (one per dedupe key); delivery_attempt is the
// per-recipient/channel try; contact_preference is the resident's channel choice.
// announcement_id is a local link (announcement has no (id, coproperty_id) unique key to point a composite FK at),
// and delivery_attempt.recipient_id holds the Better Auth user id: notification_recipient does not exist yet.
export const notificationRequest = pgTable(
  "notification_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    category: text("category").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    sourceEventId: uuid("source_event_id").notNull(),
    /** Template key; message_template does not exist yet, so this is a plain key, not an FK. */
    templateId: text("template_id"),
    announcementId: uuid("announcement_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("notification_request_dedupe_unique").on(t.copropertyId, t.dedupeKey),
    unique("notification_request_id_coproperty_unique").on(t.id, t.copropertyId),
    index("notification_request_announcement_idx").on(t.copropertyId, t.announcementId),
    check("notification_request_category_check", sql`${t.category} in ('operativa', 'comercial')`),
    copropertyIsolation("notification_request_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const deliveryAttempt = pgTable(
  "delivery_attempt",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    requestId: uuid("request_id").notNull(),
    /** Better Auth user id of the recipient (notification_recipient does not exist yet). */
    recipientId: text("recipient_id").notNull(),
    channel: text("channel").notNull(),
    status: text("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(1),
    nextAt: timestamp("next_at", { withTimezone: true }),
    /** Provider or internal reference: UNIQUE (channel, provider_ref) is the send idempotency key. */
    providerRef: text("provider_ref"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "delivery_attempt_request_fk",
      columns: [t.requestId, t.copropertyId],
      foreignColumns: [notificationRequest.id, notificationRequest.copropertyId],
    }).onDelete("cascade"),
    unique("delivery_attempt_provider_unique").on(t.channel, t.providerRef),
    index("delivery_attempt_request_idx").on(t.copropertyId, t.requestId),
    index("delivery_attempt_channel_status_idx").on(t.copropertyId, t.channel, t.status),
    check(
      "delivery_attempt_channel_check",
      sql`${t.channel} in ('in-app', 'push', 'email', 'whatsapp', 'sms')`,
    ),
    check(
      "delivery_attempt_status_check",
      sql`${t.status} in ('queued', 'sent', 'delivered', 'read', 'failed', 'dead')`,
    ),
    check("delivery_attempt_attempts_check", sql`${t.attempts} >= 0`),
    copropertyIsolation("delivery_attempt_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const contactPreference = pgTable(
  "contact_preference",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    personId: uuid("person_id").notNull(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    channel: text("channel").notNull(),
    category: text("category").notNull(),
    optInAt: timestamp("opt_in_at", { withTimezone: true }),
    optOutAt: timestamp("opt_out_at", { withTimezone: true }),
    source: text("source").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "contact_preference_person_fk",
      columns: [t.personId, t.copropertyId],
      foreignColumns: [persons.id, persons.copropertyId],
    }).onDelete("cascade"),
    // One current record per person, channel and category (spec M6 §5): an update rewrites the same row.
    unique("contact_preference_person_channel_category_unique").on(t.personId, t.channel, t.category),
    index("contact_preference_coproperty_idx").on(t.copropertyId, t.channel),
    check(
      "contact_preference_channel_check",
      sql`${t.channel} in ('in-app', 'push', 'email', 'whatsapp', 'sms')`,
    ),
    check("contact_preference_category_check", sql`${t.category} in ('operativa', 'comercial')`),
    check(
      "contact_preference_window_check",
      sql`not (${t.optInAt} is not null and ${t.optOutAt} is not null)`,
    ),
    copropertyIsolation("contact_preference_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M70 Wi-Fi de evento: una credencial por reserva confirmada (evento reservation.booking.confirmed.v1 del M7). Un solo
// usuario para los invitados, válido en la ventana de la reserva más los buffers, con tope de sesiones simultáneas igual a
// la ocupación máxima del espacio. La contraseña se guarda como hash bcrypt (para RADIUS) y cifrada (AES-256-GCM) para que
// quien reservó pueda volver a verla mientras la reserva esté activa. No hay FK a reservation: la tabla es del M7.
export const wifiEventCredential = pgTable(
  "wifi_event_credential",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    reservationId: uuid("reservation_id").notNull(),
    bookerUserId: text("booker_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    sourceEventId: uuid("source_event_id").notNull(),
    username: text("username").notNull(),
    passwordHash: text("password_hash").notNull(),
    passwordEnc: text("password_enc").notNull(),
    maxGuests: integer("max_guests").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    rotatedAt: timestamp("rotated_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    unique("wifi_event_credential_username_unique").on(t.copropertyId, t.username),
    unique("wifi_event_credential_reservation_unique").on(t.copropertyId, t.reservationId),
    unique("wifi_event_credential_source_event_unique").on(t.copropertyId, t.sourceEventId),
    check("wifi_event_credential_status_check", sql`${t.status} in ('active', 'revoked')`),
    check("wifi_event_credential_username_check", sql`${t.username} ~ '^[a-z0-9._-]{3,32}$'`),
    check("wifi_event_credential_guests_check", sql`${t.maxGuests} between 1 and 5000`),
    check("wifi_event_credential_window_check", sql`${t.validUntil} > ${t.validFrom}`),
    copropertyIsolation("wifi_event_credential_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M24 Proveedores (docs/specs/modulos/M24-proveedores.md §5). Migration 0110_m24_vendors_contracts.sql.
// Money is amount_minor (bigint, integer minor units) plus currency (ISO 4217). Never numeric, never float (RN-6).
// The tax id type is checked by the application against the country pack (RN-2), not by a CHECK here.
// idempotency_key and idempotency_fingerprint back the Idempotency-Key header of the POST routes.
export const vendors = pgTable(
  "vendors",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    taxIdType: text("tax_id_type").notNull(),
    taxId: text("tax_id").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    contactName: text("contact_name"),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    status: text("status").notNull().default("active"),
    statusReason: text("status_reason"),
    idempotencyKey: text("idempotency_key").notNull(),
    idempotencyFingerprint: text("idempotency_fingerprint").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("vendors_tax_identity_unique").on(t.copropertyId, t.taxIdType, t.taxId),
    unique("vendors_id_coproperty_uq").on(t.id, t.copropertyId),
    unique("vendors_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    index("vendors_coproperty_status_idx").on(t.copropertyId, t.status),
    index("vendors_coproperty_category_idx").on(t.copropertyId, t.category),
    check("vendors_status_check", sql`${t.status} in ('active', 'suspended', 'blocked')`),
    check(
      "vendors_status_reason_check",
      sql`${t.status} = 'active' or (${t.statusReason} is not null and btrim(${t.statusReason}) <> '')`,
    ),
    check("vendors_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    check("vendors_tax_id_check", sql`btrim(${t.taxId}) <> ''`),
    check("vendors_name_check", sql`btrim(${t.name}) <> ''`),
    copropertyIsolation("vendors_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const contracts = pgTable(
  "contracts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    vendorId: uuid("vendor_id").notNull(),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    slaText: text("sla_text"),
    amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
    currency: char("currency", { length: 3 }).notNull().default("COP"),
    /** Reference to the document in the M16 repository (D-13: linked by reference, not by foreign key). */
    documentRef: text("document_ref"),
    status: text("status").notNull().default("vigente"),
    idempotencyKey: text("idempotency_key").notNull(),
    idempotencyFingerprint: text("idempotency_fingerprint").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // The vendor must belong to the same coproperty: a contract cannot point at another tenant's vendor (cross-tenant move).
    foreignKey({
      columns: [t.vendorId, t.copropertyId],
      foreignColumns: [vendors.id, vendors.copropertyId],
      name: "contracts_vendor_same_coproperty_fk",
    }).onDelete("restrict"),
    unique("contracts_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    index("contracts_coproperty_ends_idx").on(t.copropertyId, t.endsOn),
    index("contracts_vendor_idx").on(t.vendorId),
    check("contracts_dates_check", sql`${t.endsOn} >= ${t.startsOn}`),
    check("contracts_amount_check", sql`${t.amountMinor} >= 0`),
    check("contracts_currency_check", sql`${t.currency} ~ '^[A-Z]{3}$'`),
    check("contracts_status_check", sql`${t.status} in ('vigente', 'vencido', 'terminado')`),
    copropertyIsolation("contracts_tenant_isolation", t.copropertyId),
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

// M23 patrimonio y activos (docs/specs/modulos/M23-patrimonio.md §5). Common-property assets of the coproperty. Tenant
// data: RLS by coproperty_id, FORCE in migration 0111. Depreciation and the accounting entry belong to M13 and are never
// stored here (D-4, D-5). Links point to M16 document assets and M11 work tasks by id only (no storage, no copies).
export const ASSET_CATEGORIES = [
  "vertical_transport",
  "hvac",
  "electrical",
  "hydraulic",
  "pumping",
  "furniture",
  "security_cctv",
  "fencing",
  "gym_equipment",
  "other",
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];
export const ASSET_STATUSES = ["operational", "in_maintenance", "out_of_service", "decommissioned"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];
export const ASSET_CHANGE_TYPES = ["create", "status", "location", "responsible", "value", "record", "decommission"] as const;
export type AssetChangeType = (typeof ASSET_CHANGE_TYPES)[number];

export const assets = pgTable(
  "assets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetCode: text("asset_code").notNull(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    locationZone: text("location_zone").notNull(),
    installDate: date("install_date"),
    warrantyUntil: date("warranty_until"),
    /** Acquisition value and estimated useful life are data fields only (D-4). No depreciation is computed (D-5). */
    acquisitionValueMinor: bigint("acquisition_value_minor", { mode: "number" }),
    usefulLifeMonths: integer("useful_life_months"),
    /** Referential value for the council report (RN-5). `*_minor` = centavos of COP (pesos x 100), never whole pesos. */
    valueRefMinor: bigint("value_ref_minor", { mode: "number" }),
    currencyCode: char("currency_code", { length: 3 }),
    status: text("status").notNull().default("operational"),
    /** Staff member in charge of the asset (indirect personal data). Not a foreign key: staff records live in M1/M2. */
    responsibleStaffId: uuid("responsible_staff_id"),
    /** Maintenance contractor (M24 vendor). Not a foreign key: M24 is not built yet. */
    vendorId: uuid("vendor_id"),
    statusChangedAt: timestamp("status_changed_at", { withTimezone: true }).defaultNow().notNull(),
    decommissionedAt: timestamp("decommissioned_at", { withTimezone: true }),
    decommissionReason: text("decommission_reason"),
    /** Optional council confirmation of a decommission (D-3): an M36 approval of this coproperty, recorded as evidence. */
    decommissionCouncilApprovalId: text("decommission_council_approval_id"),
    createdBy: text("created_by").notNull(),
    idempotencyKey: text("idempotency_key"),
    requestHash: char("request_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("assets_id_coproperty_unique").on(t.id, t.copropertyId),
    unique("assets_code_unique").on(t.copropertyId, t.assetCode),
    uniqueIndex("assets_idempotency_unique")
      .on(t.copropertyId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
    index("assets_status_idx").on(t.copropertyId, t.status),
    index("assets_category_idx").on(t.copropertyId, t.category),
    check("assets_code_check", sql`${t.assetCode} ~ '^[A-Z0-9][A-Z0-9-]{1,31}$'`),
    check("assets_name_check", sql`char_length(${t.name}) between 1 and 120`),
    check("assets_zone_check", sql`char_length(${t.locationZone}) between 1 and 120`),
    check("assets_category_check", sql`${t.category} in ('vertical_transport','hvac','electrical','hydraulic','pumping','furniture','security_cctv','fencing','gym_equipment','other')`),
    check("assets_status_check", sql`${t.status} in ('operational','in_maintenance','out_of_service','decommissioned')`),
    check(
      "assets_decommission_consistency_check",
      sql`(${t.status} = 'decommissioned') = (${t.decommissionedAt} is not null)`,
    ),
    check(
      "assets_warranty_order_check",
      sql`${t.warrantyUntil} is null or ${t.installDate} is null or ${t.warrantyUntil} >= ${t.installDate}`,
    ),
    check("assets_value_ref_check", sql`${t.valueRefMinor} is null or ${t.valueRefMinor} >= 0`),
    check("assets_acquisition_check", sql`${t.acquisitionValueMinor} is null or ${t.acquisitionValueMinor} >= 0`),
    check("assets_useful_life_check", sql`${t.usefulLifeMonths} is null or ${t.usefulLifeMonths} between 1 and 1200`),
    check(
      "assets_value_currency_check",
      sql`(${t.valueRefMinor} is null and ${t.acquisitionValueMinor} is null) or ${t.currencyCode} is not null`,
    ),
    copropertyIsolation("assets_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Append-only history of the asset record (spec §5.2). The app role has SELECT and INSERT only; a trigger rejects UPDATE
// and DELETE for every role (see migration 0111).
export const assetActivity = pgTable(
  "asset_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    changeType: text("change_type").notNull(),
    /** Column that changed (for example value_ref_minor, responsible_staff_id); null for the creation row. */
    fieldName: text("field_name"),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [assets.id, assets.copropertyId],
      name: "asset_activity_asset_fk",
    }),
    index("asset_activity_asset_idx").on(t.copropertyId, t.assetId, t.createdAt),
    check(
      "asset_activity_change_type_check",
      sql`${t.changeType} in ('create','status','location','responsible','value','record','decommission')`,
    ),
    copropertyIsolation("asset_activity_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Historial de servicio (US-3): an M11 work task linked to an asset by id. The M11 table is not changed (the link is
// M23's, backlog M23-2). One task belongs to at most one asset.
export const assetWorkLinks = pgTable(
  "asset_work_link",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    workTaskId: text("work_task_id").notNull(),
    linkedBy: text("linked_by").notNull(),
    idempotencyKey: text("idempotency_key"),
    requestHash: char("request_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    /** Soft unlink (M23 M6): the row stays for the history. A task may be linked again once its link is unlinked. */
    unlinkedAt: timestamp("unlinked_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [assets.id, assets.copropertyId],
      name: "asset_work_link_asset_fk",
    }),
    foreignKey({
      columns: [t.copropertyId, t.workTaskId],
      foreignColumns: [workTask.copropertyId, workTask.id],
      name: "asset_work_link_task_fk",
    }).onDelete("cascade"),
    uniqueIndex("asset_work_link_task_active_unique")
      .on(t.copropertyId, t.workTaskId)
      .where(sql`${t.unlinkedAt} is null`),
    index("asset_work_link_asset_idx").on(t.copropertyId, t.assetId),
    uniqueIndex("asset_work_link_idempotency_unique")
      .on(t.copropertyId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
    copropertyIsolation("asset_work_link_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Reference to an M16 document asset by id (spec §5, M23-3). M16 owns the file, its access and its log. Unlinking sets
// unlinked_at; the row stays for the history.
export const assetDocumentLinks = pgTable(
  "asset_document_link",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assetId: uuid("asset_id").notNull(),
    documentAssetId: uuid("document_asset_id").notNull(),
    linkedBy: text("linked_by").notNull(),
    linkedAt: timestamp("linked_at", { withTimezone: true }).defaultNow().notNull(),
    idempotencyKey: text("idempotency_key"),
    requestHash: char("request_hash", { length: 64 }),
    unlinkedAt: timestamp("unlinked_at", { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [assets.id, assets.copropertyId],
      name: "asset_document_link_asset_fk",
    }),
    foreignKey({
      columns: [t.documentAssetId, t.copropertyId],
      foreignColumns: [documentAssets.id, documentAssets.copropertyId],
      name: "asset_document_link_document_fk",
    }),
    uniqueIndex("asset_document_link_active_unique")
      .on(t.assetId, t.documentAssetId)
      .where(sql`${t.unlinkedAt} is null`),
    index("asset_document_link_asset_idx").on(t.copropertyId, t.assetId),
    uniqueIndex("asset_document_link_idempotency_unique")
      .on(t.copropertyId, t.idempotencyKey)
      .where(sql`${t.idempotencyKey} is not null`),
    copropertyIsolation("asset_document_link_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M36 approval consumed by a decommission (M23 H3). Mirrors document_approval_use: one approval backs at most one asset,
// so a council confirmation cannot decommission several assets. Rows are never updated or deleted by the app role.
export const assetDecommissionApprovalUses = pgTable(
  "asset_decommission_approval_use",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    approvalId: text("approval_id").notNull(),
    assetId: uuid("asset_id").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.assetId, t.copropertyId],
      foreignColumns: [assets.id, assets.copropertyId],
      name: "asset_decommission_approval_use_asset_fk",
    }),
    unique("asset_decommission_approval_use_unique").on(t.copropertyId, t.approvalId),
    copropertyIsolation("asset_decommission_approval_use_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M26 seguros y riesgos (docs/specs/modulos/M26-seguros.md §5). Every table is tenant data: RLS by coproperty_id, FORCE in
// migration 0112. Table names carry the insurance_ prefix (M16 uses document_). Money is bigint minor units (RN-8); the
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

// ---- M53 anti-fraude core (docs/specs/modulos/M53-anti-fraude.md §5.1). Migration 0200 (placeholder number, see the SQL
// header). Append-only: fraud_assessment and fraud_audit_event (triggers). fraud_hold: final once it leaves `open`.
// Composite FKs keep every row inside its coproperty. Enum values mirror apps/api/src/modules/fraud/rules.ts.
export const fraudAssessment = pgTable(
  "fraud_assessment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    actType: text("act_type").notNull(),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    payeeId: uuid("payee_id"),
    amountMinor: bigint("amount_minor", { mode: "number" }),
    actorUserId: text("actor_user_id").notNull(),
    ruleOutcome: text("rule_outcome").notNull(),
    rules: jsonb("rules").notNull(),
    aiStatus: text("ai_status").notNull(),
    aiOutcome: jsonb("ai_outcome"),
    aiReason: text("ai_reason"),
    finalDecision: text("final_decision").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: char("request_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("fraud_assessment_id_coproperty_unique").on(t.id, t.copropertyId),
    unique("fraud_assessment_idempotency_unique").on(t.copropertyId, t.idempotencyKey),
    index("fraud_assessment_velocity_idx").on(t.copropertyId, t.actorUserId, t.actType, t.createdAt),
    index("fraud_assessment_payee_idx").on(t.copropertyId, t.actType, t.payeeId, t.createdAt),
    index("fraud_assessment_budget_idx").on(t.copropertyId, t.createdAt),
    check("fraud_assessment_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    check(
      "fraud_assessment_act_type_check",
      sql`${t.actType} in ('vendor.bank_changed','payment.outgoing','payment.reversal','membership.role_changed','membership.invitation_create','billing.charge_waived','fund.movement')`,
    ),
    check(
      "fraud_assessment_subject_type_check",
      sql`${t.subjectType} in ('vendor','payment_intent','membership','billing_charge','fund_movement')`,
    ),
    check("fraud_assessment_amount_check", sql`${t.amountMinor} is null or ${t.amountMinor} >= 0`),
    check("fraud_assessment_rule_outcome_check", sql`${t.ruleOutcome} in ('hold','allow')`),
    check("fraud_assessment_final_decision_check", sql`${t.finalDecision} in ('hold','allow')`),
    check(
      "fraud_assessment_ai_status_check",
      sql`${t.aiStatus} in ('ok','ai_unavailable','timeout','invalid_output','ai_quota_exceeded')`,
    ),
    check(
      "fraud_assessment_fail_closed_check",
      sql`${t.finalDecision} = 'hold' or (${t.ruleOutcome} = 'allow' and ${t.aiStatus} = 'ok')`,
    ),
    check("fraud_assessment_request_hash_check", sql`${t.requestHash} ~ '^[0-9a-f]{64}$'`),
    copropertyIsolation("fraud_assessment_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Append-only claim (#286). An evaluation reserves its Idempotency-Key with a claim row and a lease before the AI call.
 * The lease is the only in-flight state: no row is updated, and an expired claim is superseded by a higher attempt.
 */
export const fraudAssessmentClaim = pgTable(
  "fraud_assessment_claim",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    attempt: integer("attempt").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    requestHash: char("request_hash", { length: 64 }).notNull(),
    leaseUntil: timestamp("lease_until", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("fraud_assessment_claim_attempt_unique").on(t.copropertyId, t.idempotencyKey, t.attempt),
    index("fraud_assessment_claim_lease_idx").on(t.copropertyId, t.leaseUntil),
    check("fraud_assessment_claim_attempt_check", sql`${t.attempt} > 0`),
    check("fraud_assessment_claim_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    check("fraud_assessment_claim_request_hash_check", sql`${t.requestHash} ~ '^[0-9a-f]{64}$'`),
    copropertyIsolation("fraud_assessment_claim_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const fraudHold = pgTable(
  "fraud_hold",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assessmentId: uuid("assessment_id").notNull(),
    status: text("status").notNull().default("open"),
    councilSubjectType: text("council_subject_type").notNull().default("fraud_hold"),
    councilApprovalId: text("council_approval_id"),
    decidedByUserId: text("decided_by_user_id"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("fraud_hold_id_coproperty_unique").on(t.id, t.copropertyId),
    unique("fraud_hold_assessment_unique").on(t.assessmentId),
    foreignKey({
      columns: [t.assessmentId, t.copropertyId],
      foreignColumns: [fraudAssessment.id, fraudAssessment.copropertyId],
      name: "fraud_hold_assessment_fk",
    }),
    uniqueIndex("fraud_hold_council_approval_unique")
      .on(t.copropertyId, t.councilApprovalId)
      .where(sql`${t.councilApprovalId} is not null`),
    index("fraud_hold_status_idx").on(t.copropertyId, t.status, t.createdAt),
    check("fraud_hold_status_check", sql`${t.status} in ('open','released','rejected')`),
    check("fraud_hold_council_subject_check", sql`${t.councilSubjectType} = 'fraud_hold'`),
    check("fraud_hold_decided_check", sql`(${t.status} = 'open') = (${t.decidedAt} is null)`),
    check("fraud_hold_released_check", sql`${t.status} <> 'released' or ${t.councilApprovalId} is not null`),
    check("fraud_hold_rejected_check", sql`${t.status} <> 'rejected' or ${t.decisionReason} is not null`),
    copropertyIsolation("fraud_hold_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const fraudAuditEvent = pgTable(
  "fraud_audit_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    assessmentId: uuid("assessment_id"),
    holdId: uuid("hold_id"),
    eventType: text("event_type").notNull(),
    actorUserId: text("actor_user_id"),
    payload: jsonb("payload").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.assessmentId, t.copropertyId],
      foreignColumns: [fraudAssessment.id, fraudAssessment.copropertyId],
      name: "fraud_audit_event_assessment_fk",
    }),
    foreignKey({
      columns: [t.holdId, t.copropertyId],
      foreignColumns: [fraudHold.id, fraudHold.copropertyId],
      name: "fraud_audit_event_hold_fk",
    }),
    index("fraud_audit_event_coproperty_idx").on(t.copropertyId, t.createdAt),
    check(
      "fraud_audit_event_type_check",
      sql`${t.eventType} in ('assessment.recorded','hold.applied','council.requested','council.unavailable','hold.released','hold.rejected')`,
    ),
    check("fraud_audit_event_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    copropertyIsolation("fraud_audit_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/** Single consumption of an M36 council approval by a hold release (migration 0201). Append-only. */
export const fraudCouncilConsumption = pgTable(
  "fraud_council_consumption",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    councilApprovalId: text("council_approval_id").notNull(),
    holdId: uuid("hold_id").notNull(),
    consumedByUserId: text("consumed_by_user_id").notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("fraud_council_consumption_approval_unique").on(t.copropertyId, t.councilApprovalId),
    unique("fraud_council_consumption_hold_unique").on(t.holdId),
    foreignKey({
      columns: [t.holdId, t.copropertyId],
      foreignColumns: [fraudHold.id, fraudHold.copropertyId],
      name: "fraud_council_consumption_hold_fk",
    }),
    check("fraud_council_consumption_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    copropertyIsolation("fraud_council_consumption_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * Intención de pago Wompi (M9). The checkout signature is computed from this row, never from client input:
 * amount and currency come from the stored intent. Tenant isolation is FORCE RLS by coproperty_id.
 */
export const paymentIntents = pgTable(
  "payment_intents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    /** Merchant reference sent to Wompi. Unique per coproperty. Embeds the coproperty id (payments/reference.ts). */
    reference: text("reference").notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    currency: text("currency").notNull().default("COP"),
    status: text("status").notNull().default("pending"),
    /** Unit that owes the charges. Null only for intents created before M8 persistence; settlement requires it. */
    unitId: uuid("unit_id"),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("payment_intents_reference_unique").on(table.copropertyId, table.reference),
    unique("payment_intents_id_coproperty_unique").on(table.id, table.copropertyId),
    foreignKey({
      name: "payment_intents_unit_fk",
      columns: [table.unitId, table.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    copropertyIsolation("payment_intents_tenant_isolation", table.copropertyId),
    check("payment_intents_amount_check", sql`${table.amountMinor} > 0`),
    check("payment_intents_currency_check", sql`${table.currency} = 'COP'`),
    check(
      "payment_intents_status_check",
      sql`${table.status} in ('pending','approved','declined','voided','error')`,
    ),
  ],
).enableRLS();

/**
 * M8 cargo: one amount owed by a unit for a period and concept, with the fund
 * that receives the money. The balance is derived from the allocations, never
 * stored. `fund_kind` uses the shared vocabulary (packages/contracts/src/funds.ts).
 */
export const billingCharges = pgTable(
  "billing_charge",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    unitId: uuid("unit_id").notNull(),
    /** First day of the month, YYYY-MM-DD. */
    period: date("period", { mode: "string" }).notNull(),
    concept: text("concept").notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    /** Destination fund: operativo, imprevistos, extraordinario, inversion or estabilizacion. */
    fundKind: text("fund_kind").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    status: text("status").notNull().default("open"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("billing_charge_id_coproperty_unique").on(t.id, t.copropertyId),
    unique("billing_charge_period_concept_unique").on(t.copropertyId, t.unitId, t.period, t.concept),
    foreignKey({
      name: "billing_charge_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    index("billing_charge_open_idx").on(t.copropertyId, t.status, t.dueDate),
    index("billing_charge_fund_idx").on(t.copropertyId, t.fundKind),
    check("billing_charge_amount_check", sql`${t.amountMinor} > 0`),
    check(
      "billing_charge_fund_kind_check",
      sql`${t.fundKind} in ('operativo','imprevistos','extraordinario','inversion','estabilizacion')`,
    ),
    check("billing_charge_status_check", sql`${t.status} in ('open','settled','void')`),
    check("billing_charge_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    copropertyIsolation("billing_charge_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * M8 settlement: one Wompi transaction applied at most once (RN-1). The unique
 * transaction id is the idempotency key of the ledger, not the webhook dedupe.
 * `unapplied_minor` is the credit left on the unit after all open charges.
 */
export const paymentSettlements = pgTable(
  "payment_settlement",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // RF-161..167 batch (migration 0144): direct tenant FK, like billing_charge. The 0135 hand SQL created
    // this table after the 0132 sweep without it, which the G-TENANT 1e inventory now flags.
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    paymentIntentId: uuid("payment_intent_id").notNull(),
    /** Wompi transaction id. Globally unique: a redelivery can never apply twice. */
    wompiTransactionId: text("wompi_transaction_id").notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    unappliedMinor: bigint("unapplied_minor", { mode: "bigint" }).notNull().default(sql`0`),
    status: text("status").notNull().default("applied"),
    appliedAt: timestamp("applied_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("payment_settlement_transaction_unique").on(t.wompiTransactionId),
    unique("payment_settlement_intent_unique").on(t.paymentIntentId),
    unique("payment_settlement_id_coproperty_unique").on(t.id, t.copropertyId),
    foreignKey({
      name: "payment_settlement_intent_fk",
      columns: [t.paymentIntentId, t.copropertyId],
      foreignColumns: [paymentIntents.id, paymentIntents.copropertyId],
    }).onDelete("restrict"),
    index("payment_settlement_coproperty_idx").on(t.copropertyId, t.appliedAt),
    check("payment_settlement_amount_check", sql`${t.amountMinor} > 0`),
    check("payment_settlement_unapplied_check", sql`${t.unappliedMinor} >= 0 and ${t.unappliedMinor} <= ${t.amountMinor}`),
    check("payment_settlement_status_check", sql`${t.status} in ('applied','reversed')`),
    copropertyIsolation("payment_settlement_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

/**
 * M8 ledger allocation: the append-only split of a settlement across charges,
 * with the fund kind snapshot of the charge. A reversal is a new row linked to
 * the original, never an edit.
 */
export const paymentAllocations = pgTable(
  "payment_allocation",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Direct tenant FK (migration 0144), same note as payment_settlement above.
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    settlementId: uuid("settlement_id").notNull(),
    chargeId: uuid("charge_id").notNull(),
    fundKind: text("fund_kind").notNull(),
    interestAmountMinor: bigint("interest_amount_minor", { mode: "bigint" }).notNull().default(sql`0`),
    capitalAmountMinor: bigint("capital_amount_minor", { mode: "bigint" }).notNull(),
    amountMinor: bigint("amount_minor", { mode: "bigint" }).notNull(),
    kind: text("kind").notNull().default("payment"),
    reversalOf: uuid("reversal_of"),
    reason: text("reason"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("payment_allocation_settlement_charge_unique").on(t.settlementId, t.chargeId),
    unique("payment_allocation_reversal_unique").on(t.reversalOf),
    foreignKey({
      name: "payment_allocation_settlement_fk",
      columns: [t.settlementId, t.copropertyId],
      foreignColumns: [paymentSettlements.id, paymentSettlements.copropertyId],
    }).onDelete("restrict"),
    foreignKey({
      name: "payment_allocation_charge_fk",
      columns: [t.chargeId, t.copropertyId],
      foreignColumns: [billingCharges.id, billingCharges.copropertyId],
    }).onDelete("restrict"),
    index("payment_allocation_charge_idx").on(t.chargeId),
    check("payment_allocation_amount_check", sql`${t.amountMinor} > 0`),
    check("payment_allocation_parts_check", sql`${t.amountMinor} = ${t.interestAmountMinor} + ${t.capitalAmountMinor}`),
    check("payment_allocation_parts_sign_check", sql`${t.interestAmountMinor} >= 0 and ${t.capitalAmountMinor} >= 0`),
    check("payment_allocation_fund_kind_check", sql`${t.fundKind} in ('operativo','imprevistos','extraordinario','inversion','estabilizacion')`),
    check("payment_allocation_kind_check", sql`${t.kind} in ('payment','reversal')`),
    check(
      "payment_allocation_reversal_check",
      sql`${t.kind} = 'payment' or (${t.reversalOf} is not null and length(trim(coalesce(${t.reason}, ''))) > 0)`,
    ),
    copropertyIsolation("payment_allocation_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M75 Visión 360, núcleo analítico (migration 0103, ADR-035). Sin PII: ver docs/specs/propostas/M75-vision-360-analytics-prediccion.md.
// analytics_fact_daily é particionada por mês na migração (PARTITION BY RANGE (day)); o schema a descreve como tabela comum.
// Leitura de carteira: política adicional que usa analytics_portfolio_ids() (SECURITY DEFINER, só com app.portfolio_scope = 'on').
const analyticsPortfolioRead = (name: string, column: PgColumn) =>
  pgPolicy(name, {
    as: "permissive",
    for: "select",
    to: "gestiaph_app",
    using: sql`${column} = any (analytics_portfolio_ids())`,
  });

export const analyticsMetricDef = pgTable(
  "analytics_metric_def",
  {
    metricKey: text("metric_key").notNull(),
    version: integer("version").notNull(),
    domain: text("domain").notNull(),
    unit: text("unit").notNull(),
    kind: text("kind").notNull(),
    agg: text("agg").notNull(),
    sensitivity: text("sensitivity").notNull().default("normal"),
    minCell: integer("min_cell").notNull().default(5),
    audienceMinRole: text("audience_min_role").notNull(),
    ownerModule: text("owner_module").notNull(),
    sourceOfTruth: text("source_of_truth").notNull(),
    dims: text("dims").array().notNull().default(sql`'{}'::text[]`),
  },
  (t) => [
    primaryKey({ name: "analytics_metric_def_pk", columns: [t.metricKey, t.version] }),
    check("analytics_metric_def_unit_check", sql`${t.unit} in ('count', 'minor', 'bps', 'seconds', 'days', 'gauge_count', 'ratio_x100', 'bytes')`),
    check("analytics_metric_def_kind_check", sql`${t.kind} in ('flow', 'gauge', 'rate')`),
    check("analytics_metric_def_agg_check", sql`${t.agg} in ('sum', 'last', 'ratio', 'hist', 'sketch')`),
    check("analytics_metric_def_sensitivity_check", sql`${t.sensitivity} in ('normal', 'sensitive')`),
    check("analytics_metric_def_source_check", sql`${t.sourceOfTruth} in ('event', 'snapshot')`),
    check("analytics_metric_def_min_cell_check", sql`${t.minCell} >= 5`),
  ],
);

export const analyticsFactDaily = pgTable(
  "analytics_fact_daily",
  {
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    metricKey: text("metric_key").notNull(),
    day: date("day").notNull(),
    dimKey: text("dim_key").notNull().default(""),
    value: bigint("value", { mode: "bigint" }).notNull().default(sql`0`),
    denominator: bigint("denominator", { mode: "bigint" }),
    n: bigint("n", { mode: "bigint" }).notNull().default(sql`0`),
    source: text("source").notNull(),
    defVersion: integer("def_version").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "analytics_fact_daily_pk", columns: [t.copropertyId, t.metricKey, t.day, t.dimKey] }),
    check("analytics_fact_daily_dim_check", sql`${t.dimKey} ~ '^[a-z0-9_:.=,\\-]{0,64}$'`),
    check("analytics_fact_daily_source_check", sql`${t.source} in ('event', 'snapshot', 'reconcile')`),
    check("analytics_fact_daily_n_check", sql`${t.n} >= 0`),
    copropertyIsolation("analytics_fact_daily_tenant", t.copropertyId),
    analyticsPortfolioRead("analytics_fact_daily_portfolio_read", t.copropertyId),
  ],
).enableRLS();

export const analyticsMetricLatest = pgTable(
  "analytics_metric_latest",
  {
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    metricKey: text("metric_key").notNull(),
    dimKey: text("dim_key").notNull().default(""),
    day: date("day").notNull(),
    value: bigint("value", { mode: "bigint" }).notNull(),
    denominator: bigint("denominator", { mode: "bigint" }),
    n: bigint("n", { mode: "bigint" }).notNull(),
    defVersion: integer("def_version").notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "analytics_metric_latest_pk", columns: [t.copropertyId, t.metricKey, t.dimKey] }),
    check("analytics_metric_latest_dim_check", sql`${t.dimKey} ~ '^[a-z0-9_:.=,\\-]{0,64}$'`),
    copropertyIsolation("analytics_metric_latest_tenant", t.copropertyId),
    analyticsPortfolioRead("analytics_metric_latest_portfolio_read", t.copropertyId),
  ],
).enableRLS();

export const analyticsAppliedEvent = pgTable(
  "analytics_applied_event",
  {
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    projector: text("projector").notNull(),
    eventId: uuid("event_id").notNull(),
    appliedAt: timestamp("applied_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "analytics_applied_event_pk", columns: [t.copropertyId, t.projector, t.eventId] }),
    copropertyIsolation("analytics_applied_event_tenant", t.copropertyId),
  ],
).enableRLS();

export const analyticsCoverage = pgTable(
  "analytics_coverage",
  {
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    metricKey: text("metric_key").notNull(),
    day: date("day").notNull(),
    state: text("state").notNull(),
    reason: text("reason"),
  },
  (t) => [
    primaryKey({ name: "analytics_coverage_pk", columns: [t.copropertyId, t.metricKey, t.day] }),
    check("analytics_coverage_state_check", sql`${t.state} in ('ok', 'partial', 'sin_datos')`),
    check(
      "analytics_coverage_reason_check",
      sql`${t.reason} is null or ${t.reason} in ('no_emitter', 'collector_failed', 'window_open', 'late_event')`,
    ),
    copropertyIsolation("analytics_coverage_tenant", t.copropertyId),
    analyticsPortfolioRead("analytics_coverage_portfolio_read", t.copropertyId),
  ],
).enableRLS();

export const analyticsProjectorDlq = pgTable(
  "analytics_projector_dlq",
  {
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    projector: text("projector").notNull(),
    eventId: uuid("event_id").notNull(),
    attempts: integer("attempts").notNull().default(1),
    error: text("error").notNull(),
    failedAt: timestamp("failed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ name: "analytics_projector_dlq_pk", columns: [t.copropertyId, t.projector, t.eventId] }),
    check("analytics_projector_dlq_error_check", sql`length(${t.error}) <= 500`),
    copropertyIsolation("analytics_projector_dlq_tenant", t.copropertyId),
  ],
).enableRLS();

// M69 intranet, slice 2: eventos y agenda de la copropiedad. Migration 0102 (queue turn after 0101_m52_staff_core).
// Only admin_ph writes events (checked in the API). RSVP is one row per user and event; the API uses the session user only.
export const intranetEvent = pgTable(
  "intranet_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    location: text("location"),
    audience: text("audience").notNull().default("all"),
    status: text("status").notNull().default("scheduled"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    // RFC 5545 SEQUENCE: bumped on every edit/cancellation so calendar clients accept the re-import.
    sequence: integer("sequence").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("intranet_event_id_coproperty_unique").on(t.id, t.copropertyId),
    index("intranet_event_agenda_idx").on(t.copropertyId, t.startsAt, t.id),
    check("intranet_event_title_check", sql`char_length(btrim(${t.title})) between 1 and 200`),
    check("intranet_event_description_check", sql`char_length(${t.description}) <= 5000`),
    check("intranet_event_location_check", sql`${t.location} is null or char_length(btrim(${t.location})) between 1 and 200`),
    check("intranet_event_audience_check", sql`${t.audience} in ('all', 'owners')`),
    check("intranet_event_status_check", sql`${t.status} in ('scheduled', 'cancelled')`),
    check("intranet_event_time_check", sql`${t.endsAt} > ${t.startsAt}`),
    copropertyIsolation("intranet_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const intranetEventRsvp = pgTable(
  "intranet_event_rsvp",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    eventId: uuid("event_id").notNull(),
    userId: text("user_id").notNull(),
    response: text("response").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("intranet_event_rsvp_unique").on(t.eventId, t.userId),
    // Composite FK: an RSVP can only point at an event of its own coproperty, even if RLS were bypassed.
    foreignKey({
      name: "intranet_event_rsvp_event_coproperty_fk",
      columns: [t.eventId, t.copropertyId],
      foreignColumns: [intranetEvent.id, intranetEvent.copropertyId],
    }).onDelete("restrict"),
    check("intranet_event_rsvp_response_check", sql`${t.response} in ('going', 'not_going')`),
    copropertyIsolation("intranet_event_rsvp_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Time entries (M39 asistencia laboral, capacidad 1). APPEND-ONLY: the migration grants only SELECT and INSERT
// (no UPDATE/DELETE). A correction is a new row with correction_of. kind alternates per staff member (entry, exit);
// that rule is enforced by the service under a row lock, and the server clock sets occurred_at (RN-1).
export const timeEntries = pgTable(
  "time_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    staffMemberId: uuid("staff_member_id").notNull(),
    kind: text("kind").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    source: text("source").notNull(),
    deviceId: uuid("device_id"),
    vendorEventId: text("vendor_event_id"),
    correctionOf: uuid("correction_of"),
    countryCode: char("country_code", { length: 2 }).notNull(),
  },
  (t) => [
    foreignKey({
      name: "time_entry_staff_fk",
      columns: [t.copropertyId, t.staffMemberId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    check("time_entry_kind_check", sql`${t.kind} in ('entry', 'exit')`),
    check("time_entry_source_check", sql`${t.source} in ('qr', 'app')`),
    index("time_entry_staff_occurred_idx").on(t.copropertyId, t.staffMemberId, t.occurredAt),
    // CISO (M39): a correction must reference an entry of the same coproperty. Target of the composite FK below.
    unique("time_entry_coproperty_id_unique").on(t.copropertyId, t.id),
    foreignKey({
      name: "time_entry_correction_fk",
      columns: [t.copropertyId, t.correctionOf],
      foreignColumns: [t.copropertyId, t.id],
    }).onDelete("restrict"),
    // Rule C (#634): born TO gestiaph_app, like copropertyIsolation (helper already emits TO gestiaph_app since 0108).
    pgPolicy("time_entry_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
  ],
).enableRLS();

// M39 attendance turno/puesto/politica/excepcion (#551) and overtime pre-approval (#552/#553).
// Every table is tenant-scoped (coproperty_id, rule C policy TO gestiaph_app) and references staff/time
// entries through composite tenant FKs, so a row can never point at another coproperty's person or mark.
// attendance_policies is one row per coproperty (configured, not copied between tenants).
export const attendancePolicies = pgTable(
  "attendance_policies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    rulePackId: text("rule_pack_id").notNull(),
    geoEnabled: boolean("geo_enabled").notNull().default(false),
    biometricEnabled: boolean("biometric_enabled").notNull().default(false),
    earlyToleranceMinutes: integer("early_tolerance_minutes").notNull().default(0),
    lateToleranceMinutes: integer("late_tolerance_minutes").notNull().default(0),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("attendance_policy_coproperty_unique").on(t.copropertyId),
    check("attendance_policy_rule_pack_check", sql`char_length(btrim(${t.rulePackId})) between 1 and 80`),
    check(
      "attendance_policy_tolerance_check",
      sql`${t.earlyToleranceMinutes} between 0 and 240 and ${t.lateToleranceMinutes} between 0 and 240`,
    ),
    copropertyIsolation("attendance_policy_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const attendancePosts = pgTable(
  "attendance_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // Tenant-consistent target for attendance_shifts.post_id.
    unique("attendance_post_coproperty_id_unique").on(t.copropertyId, t.id),
    unique("attendance_post_code_unique").on(t.copropertyId, t.code),
    check("attendance_post_code_check", sql`${t.code} ~ '^[A-Za-z0-9_-]{1,40}$'`),
    check("attendance_post_name_check", sql`char_length(btrim(${t.name})) between 1 and 120`),
    copropertyIsolation("attendance_post_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const attendanceShifts = pgTable(
  "attendance_shifts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    postId: uuid("post_id"),
    staffMemberId: uuid("staff_member_id"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "attendance_shift_post_fk",
      columns: [t.copropertyId, t.postId],
      foreignColumns: [attendancePosts.copropertyId, attendancePosts.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "attendance_shift_staff_fk",
      columns: [t.copropertyId, t.staffMemberId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    check("attendance_shift_status_check", sql`${t.status} in ('draft', 'published', 'cancelled')`),
    check(
      "attendance_shift_window_check",
      sql`${t.endsAt} > ${t.startsAt} and ${t.endsAt} - ${t.startsAt} <= interval '24 hours'`,
    ),
    index("attendance_shift_staff_starts_idx").on(t.copropertyId, t.staffMemberId, t.startsAt),
    copropertyIsolation("attendance_shift_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const attendanceExceptions = pgTable(
  "attendance_exceptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    staffMemberId: uuid("staff_member_id").notNull(),
    timeEntryId: uuid("time_entry_id"),
    type: text("type").notNull(),
    status: text("status").notNull().default("requested"),
    requestedBy: text("requested_by").notNull(),
    approvedBy: text("approved_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "attendance_exception_staff_fk",
      columns: [t.copropertyId, t.staffMemberId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "attendance_exception_time_entry_fk",
      columns: [t.copropertyId, t.timeEntryId],
      foreignColumns: [timeEntries.copropertyId, timeEntries.id],
    }).onDelete("restrict"),
    check(
      "attendance_exception_type_check",
      sql`${t.type} in ('missing_punch', 'late', 'unclosed_exit', 'absence', 'overtime')`,
    ),
    check("attendance_exception_status_check", sql`${t.status} in ('requested', 'approved', 'rejected')`),
    // A requested exception has no decider; a decided one has a decider distinct from the requester (C-16).
    check(
      "attendance_exception_decision_check",
      sql`(${t.status} = 'requested' and ${t.approvedBy} is null)
        or (${t.status} in ('approved', 'rejected') and ${t.approvedBy} is not null and ${t.approvedBy} <> ${t.requestedBy})`,
    ),
    index("attendance_exception_staff_idx").on(t.copropertyId, t.staffMemberId),
    copropertyIsolation("attendance_exception_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const overtimePreApprovals = pgTable(
  "overtime_pre_approvals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    staffMemberId: uuid("staff_member_id").notNull(),
    requestedBy: text("requested_by").notNull(),
    requestedByRoles: jsonb("requested_by_roles").$type<string[]>().notNull(),
    approvedBy: text("approved_by"),
    date: date("date").notNull(),
    minutesRequested: integer("minutes_requested").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "overtime_pre_approval_staff_fk",
      columns: [t.copropertyId, t.staffMemberId],
      foreignColumns: [staffMembers.copropertyId, staffMembers.id],
    }).onDelete("restrict"),
    check("overtime_pre_approval_minutes_check", sql`${t.minutesRequested} between 1 and 1440`),
    check(
      "overtime_pre_approval_status_check",
      sql`${t.status} in ('pending', 'approved', 'rejected', 'cancelled')`,
    ),
    // C-16: a pending request has no approver; a decided one has an approver distinct from the requester.
    check(
      "overtime_pre_approval_decision_check",
      sql`(${t.status} in ('pending', 'cancelled') and ${t.approvedBy} is null)
        or (${t.status} in ('approved', 'rejected') and ${t.approvedBy} is not null and ${t.approvedBy} <> ${t.requestedBy})`,
    ),
    index("overtime_pre_approval_staff_date_idx").on(t.copropertyId, t.staffMemberId, t.date),
    copropertyIsolation("overtime_pre_approval_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M13 fiscal (DIAN manual provider). Numbering ranges and consumed consecutives are per issuer and per
// coproperty (RLS). A consecutive is consumed once (unique), and a rejected one stays as "anulada" with
// the DIAN reason, so a corrected invoice takes the next number (review-findings #531-#534, decision #534).
export const fiscalNumberingRange = pgTable(
  "fiscal_numbering_range",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    issuerNit: text("issuer_nit").notNull(),
    prefix: text("prefix").notNull(),
    rangeFrom: bigint("range_from", { mode: "bigint" }).notNull(),
    rangeTo: bigint("range_to", { mode: "bigint" }).notNull(),
    validUntil: date("valid_until").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("fiscal_numbering_range_unique").on(t.copropertyId, t.issuerNit, t.prefix, t.rangeFrom),
    check("fiscal_numbering_range_bounds_check", sql`${t.rangeFrom} >= 1 AND ${t.rangeTo} >= ${t.rangeFrom}`),
    copropertyIsolation("fiscal_numbering_range_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const fiscalEmissionNumber = pgTable(
  "fiscal_emission_number",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    issuerNit: text("issuer_nit").notNull(),
    prefix: text("prefix").notNull(),
    consecutive: bigint("consecutive", { mode: "bigint" }).notNull(),
    state: text("state").notNull(),
    cufe: text("cufe"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // #532: a prefix and consecutive are consumed once per issuer. #533: the key includes coproperty_id.
    unique("fiscal_emission_number_unique").on(t.copropertyId, t.issuerNit, t.prefix, t.consecutive),
    check("fiscal_emission_number_state_check", sql`${t.state} in ('registrada','anulada')`),
    check(
      "fiscal_emission_number_reason_check",
      sql`(${t.state} = 'anulada') = (${t.reason} is not null)`,
    ),
    copropertyIsolation("fiscal_emission_number_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M13 fiscal "a emitir" queue (manual DIAN provider). Persists the state machine of
// modules/fiscal/providers/queue.ts so the HTTP routes act on the same item: register the portal record,
// bill it, reject it (the rejected consecutive stays anulada and is never reused, #534) or cancel it.
// pre_invoice/record/anuladas are JSON; money is stored as decimal strings because JSON has no bigint.
export const fiscalQueueItem = pgTable(
  "fiscal_queue_item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    issuerNit: text("issuer_nit").notNull(),
    prefix: text("prefix").notNull(),
    state: text("state").notNull(),
    preInvoice: jsonb("pre_invoice").notNull(),
    record: jsonb("record"),
    reason: text("reason"),
    anuladas: jsonb("anuladas").notNull().default(sql`'[]'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check(
      "fiscal_queue_item_state_check",
      sql`${t.state} in ('a_emitir','contingencia','registrada','faturada','cancelada')`,
    ),
    index("fiscal_queue_item_issuer_idx").on(t.copropertyId, t.issuerNit, t.prefix, t.state),
    copropertyIsolation("fiscal_queue_item_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M60 metering (RF-132 / #404): saas_plan, saas_subscription, saas_usage_counter.
// Minimum metering model so add-ons are cobráveis: a plan has a recurring price
// in minor units, a subscription gates consumption, and a counter tracks usage
// against an optional per-period limit. All amounts are bigint minor units;
// nothing here is a hard-coded tariff (prices come from the plan/catalog).
export const saasPlan = pgTable(
  "saas_plan",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    priceMinor: bigint("price_minor", { mode: "bigint" }).notNull(),
    currency: char("currency", { length: 3 }).notNull(),
    interval: text("interval").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("saas_plan_code_coproperty_unique").on(t.copropertyId, t.code),
    check("saas_plan_price_check", sql`${t.priceMinor} >= 0`),
    check("saas_plan_currency_check", sql`${t.currency} ~ '^[A-Z]{3}$'`),
    check("saas_plan_interval_check", sql`${t.interval} in ('month', 'year')`),
    copropertyIsolation("saas_plan_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const saasSubscription = pgTable(
  "saas_subscription",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => saasPlan.id, { onDelete: "restrict" }),
    status: text("status").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("saas_subscription_status_check", sql`${t.status} in ('active', 'paused', 'canceled')`),
    copropertyIsolation("saas_subscription_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const saasUsageCounter = pgTable(
  "saas_usage_counter",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    metric: text("metric").notNull(),
    period: text("period").notNull(),
    value: bigint("value", { mode: "bigint" }).notNull().default(sql`0`),
    limit: bigint("limit", { mode: "bigint" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("saas_usage_counter_unique").on(t.copropertyId, t.metric, t.period),
    check("saas_usage_counter_value_check", sql`${t.value} >= 0`),
    check("saas_usage_counter_limit_check", sql`${t.limit} is null or ${t.limit} >= 0`),
    copropertyIsolation("saas_usage_counter_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M13 retention engine (RF-126 / #398): saas_retention_rule and the audit table
// saas_retention_applied. A rule is declared (type + rateBps + sourceRef); no
// tariff or legal base is hard-coded (M13 RN-16, C-1). Every application is
// persisted with base, withheld amount and source so it is auditable.
export const saasRetentionRule = pgTable(
  "saas_retention_rule",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    type: text("type").notNull(),
    rateBps: bigint("rate_bps", { mode: "bigint" }).notNull(),
    sourceRef: text("source_ref").notNull(),
    countryCode: char("country_code", { length: 2 }).notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("saas_retention_rule_type_coproperty_unique").on(t.copropertyId, t.type),
    check("saas_retention_rule_rate_check", sql`${t.rateBps} >= 0 AND ${t.rateBps} <= 10000`),
    check("saas_retention_rule_source_check", sql`length(${t.sourceRef}) > 0`),
    check("saas_retention_rule_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    copropertyIsolation("saas_retention_rule_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const saasRetentionApplied = pgTable(
  "saas_retention_applied",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id")
      .notNull()
      .references(() => coproperties.id, { onDelete: "restrict" }),
    retentionRuleId: uuid("retention_rule_id")
      .notNull()
      .references(() => saasRetentionRule.id, { onDelete: "restrict" }),
    baseMinor: bigint("base_minor", { mode: "bigint" }).notNull(),
    withheldMinor: bigint("withheld_minor", { mode: "bigint" }).notNull(),
    period: text("period").notNull(),
    reference: text("reference"),
    appliedAt: timestamp("applied_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("saas_retention_applied_base_check", sql`${t.baseMinor} >= 0`),
    check("saas_retention_applied_withheld_check", sql`${t.withheldMinor} >= 0`),
    index("saas_retention_applied_rule_idx").on(t.copropertyId, t.retentionRuleId, t.period),
    copropertyIsolation("saas_retention_applied_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M18 Mudanzas (PR 1, move core). Spec docs/specs/modulos/M18-mudanzas-censos.md §5.
// move_policy: one row per coproperty. A NULL limit means that rule is off; no legal default lives in code (C-3).
// [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] values for quota, lead time and blackout are set by the administration.
export const movePolicy = pgTable(
  "move_policy",
  {
    copropertyId: uuid("coproperty_id")
      .primaryKey()
      .references(() => coproperties.id, { onDelete: "cascade" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    maxMovesPerDay: integer("max_moves_per_day"),
    // Minutes after 00:00 in America/Bogota. Both NULL (off) or both set with start < end.
    allowedStartMinute: integer("allowed_start_minute"),
    allowedEndMinute: integer("allowed_end_minute"),
    blackoutDates: date("blackout_dates").array(),
    leadTimeDays: integer("lead_time_days"),
    updatedBy: text("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("move_policy_max_moves_check", sql`${t.maxMovesPerDay} is null or ${t.maxMovesPerDay} > 0`),
    check("move_policy_lead_time_check", sql`${t.leadTimeDays} is null or ${t.leadTimeDays} >= 0`),
    check(
      "move_policy_hours_check",
      sql`(${t.allowedStartMinute} is null and ${t.allowedEndMinute} is null) or (${t.allowedStartMinute} is not null and ${t.allowedEndMinute} is not null and ${t.allowedStartMinute} >= 0 and ${t.allowedEndMinute} <= 1440 and ${t.allowedStartMinute} < ${t.allowedEndMinute})`,
    ),
    copropertyIsolation("move_policy_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// move_request: one solicitud of entry or exit for one unit. The clear plate is never stored: only an HMAC (vehicle_plate_hash).
// token_hash is the SHA-256 of the gate QR token, shown once at approval. client_event_id makes creation idempotent per coproperty.
export const moveRequest = pgTable(
  "move_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    unitId: uuid("unit_id").notNull(),
    direction: text("direction").notNull(),
    status: text("status").notNull().default("requested"),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    windowEnd: timestamp("window_end", { withTimezone: true }).notNull(),
    companyName: text("company_name").notNull(),
    vehiclePlateHash: text("vehicle_plate_hash"),
    requestedBy: text("requested_by").notNull(),
    decidedBy: text("decided_by"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decisionReason: text("decision_reason"),
    tokenHash: text("token_hash"),
    clientEventId: text("client_event_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "move_request_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }),
    check("move_request_direction_check", sql`${t.direction} in ('in', 'out')`),
    check(
      "move_request_status_check",
      sql`${t.status} in ('requested', 'approved', 'rejected', 'scheduled', 'in_progress', 'completed', 'cancelled')`,
    ),
    check("move_request_window_check", sql`${t.windowEnd} > ${t.windowStart}`),
    unique("move_request_client_event_unique").on(t.copropertyId, t.clientEventId),
    unique("move_request_token_hash_unique").on(t.tokenHash),
    index("move_request_window_idx").on(t.copropertyId, t.windowStart),
    copropertyIsolation("move_request_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M19 IA (PR 1): per-tenant daily token budget, append-only run ledger and tool-call log.
// The ledger stores ids, token counts and hashes only: never a prompt, a reply or resident text (spec M19 RN-11).
// A missing budget row or a NULL limit means no AI calls (fail closed). Append-only triggers are in the migration
// (drizzle does not model triggers): UPDATE and DELETE on ai_run and ai_tool_call raise an error (spec T-13).
export const aiBudget = pgTable(
  "ai_budget",
  {
    copropertyId: uuid("coproperty_id").primaryKey().references(() => coproperties.id, { onDelete: "restrict" }),
    dailyTokenLimit: integer("daily_token_limit"),
    // Own budget of the fraud_risk_assessment purpose (M19 decision support). NULL means no such calls (fail closed).
    fraudRiskDailyTokenLimit: integer("fraud_risk_daily_token_limit"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("ai_budget_limit_check", sql`${t.dailyTokenLimit} is null or ${t.dailyTokenLimit} >= 0`),
    check(
      "ai_budget_fraud_risk_limit_check",
      sql`${t.fraudRiskDailyTokenLimit} is null or ${t.fraudRiskDailyTokenLimit} >= 0`,
    ),
    copropertyIsolation("ai_budget_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const aiRun = pgTable(
  "ai_run",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    actorUserId: text("actor_user_id").notNull(),
    purpose: text("purpose").notNull(),
    modelId: text("model_id").notNull(),
    status: text("status").notNull(),
    promptTokens: integer("prompt_tokens").notNull(),
    completionTokens: integer("completion_tokens").notNull(),
    inputHash: char("input_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("ai_run_coproperty_id_unique").on(t.copropertyId, t.id),
    index("ai_run_coproperty_created_idx").on(t.copropertyId, t.createdAt),
    check(
      "ai_run_purpose_check",
      sql`${t.purpose} in ('reply', 'classify', 'summarize', 'portero', 'fraud_risk_assessment')`,
    ),
    check("ai_run_status_check", sql`${t.status} in ('completed', 'failed')`),
    check("ai_run_tokens_check", sql`${t.promptTokens} >= 0 and ${t.completionTokens} >= 0`),
    copropertyIsolation("ai_run_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const aiToolCall = pgTable(
  "ai_tool_call",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    aiRunId: uuid("ai_run_id").notNull(),
    toolName: text("tool_name").notNull(),
    status: text("status").notNull(),
    argumentHash: char("argument_hash", { length: 64 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("ai_tool_call_run_idx").on(t.copropertyId, t.aiRunId),
    foreignKey({
      name: "ai_tool_call_run_fk",
      columns: [t.copropertyId, t.aiRunId],
      foreignColumns: [aiRun.copropertyId, aiRun.id],
    }),
    check("ai_tool_call_status_check", sql`${t.status} in ('ok', 'denied', 'error')`),
    copropertyIsolation("ai_tool_call_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// ---- M42 Agent OS core (M42 migration, renumber pending in the migration queue; PR2): mandates, runs, tool calls, approvals, kill switch.
// Rules: tool_calls is append-only (triggers on UPDATE, DELETE and TRUNCATE; no grant beyond SELECT and INSERT);
// ai_runs and approval_requests and kill_switch change only granted columns, through transition triggers; no table
// grants DELETE to the app role. Money: value_limit_minor is COP minor unit; cost_micro_usd is micro-USD (bigint).
// No free text in tool_calls: only hashes and identifiers.

// Mandate approved by the coproperty for an agent: which modules and tools, and up to what value (COP minor unit).
export const agentMandates = pgTable(
  "gaos_agent_mandates",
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
  "gaos_ai_runs",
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
    pgPolicy("ai_runs_platform_kill_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${isPlatformOperator} and ${t.status} in ('queued', 'running', 'awaiting_approval', 'paused', 'killed')`,
    }),
    pgPolicy("ai_runs_platform_kill_write", {
      as: "permissive",
      for: "update",
      to: "gestiaph_app",
      using: sql`${isPlatformOperator} and ${t.status} in ('queued', 'running', 'awaiting_approval', 'paused')`,
      withCheck: sql`${isPlatformOperator} and ${t.status} = 'killed'`,
    }),
  ],
).enableRLS();

// Record of each tool call, chained by hash. seq = 1 is the genesis link: prev_hash is NULL there and set afterwards
// (CHECK tool_calls_genesis_check). hash covers ai_run_id, seq, tool_id, risk_class, input_hash, output_hash, prev_hash.
// Append-only: the app role has SELECT and INSERT; triggers reject UPDATE, DELETE and TRUNCATE (event_store, 0004).
export const toolCalls = pgTable(
  "gaos_tool_calls",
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
  "gaos_approval_requests",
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
    pgPolicy("approval_requests_platform_expire_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${isPlatformOperator} and ${t.status} in ('pending', 'expired')`,
    }),
    pgPolicy("approval_requests_platform_expire_write", {
      as: "permissive",
      for: "update",
      to: "gestiaph_app",
      using: sql`${isPlatformOperator} and ${t.status} = 'pending'`,
      withCheck: sql`${isPlatformOperator} and ${t.status} = 'expired'`,
    }),
  ],
).enableRLS();

// Kill switch. Vocabulary: state 'active' (M53 "on") or 'released' (M53 "off"). Scope is global (coproperty_id null),
// tenant, module or agent. Only active -> released is allowed (trigger kill_switch_guard), and it needs an approved
// ApprovalRequest of the same coproperty (composite FK). Global rows are readable by every tenant and written only by
// a platform operator through gestiaph_app (operator predicate); a global switch cannot be released yet (see the migration header).
export const killSwitch = pgTable(
  "gaos_kill_switch",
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
      to: "gestiaph_app",
      using: sql`${t.copropertyId} = ${currentCoproperty}`,
      withCheck: sql`${t.copropertyId} = ${currentCoproperty}`,
    }),
    pgPolicy("kill_switch_global_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: sql`${t.scope} = 'global'`,
    }),
    pgPolicy("kill_switch_platform_write", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${isPlatformOperator} and ${t.scope} = 'global'`,
      withCheck: sql`${isPlatformOperator} and ${t.scope} = 'global'`,
    }),
  ],
).enableRLS();

// Audit of the global kill switch (no tenant): written only by a platform operator through gestiaph_app, append-only.
export const killSwitchAudit = pgTable(
  "gaos_kill_switch_audit",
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
    pgPolicy("kill_switch_audit_platform_read", {
      as: "permissive",
      for: "select",
      to: "gestiaph_app",
      using: isPlatformOperator,
    }),
    pgPolicy("kill_switch_audit_platform_insert", {
      as: "permissive",
      for: "insert",
      to: "gestiaph_app",
      withCheck: isPlatformOperator,
    }),
  ],
).enableRLS();

// ---- M5 PQRS history (docs/specs/modulos/M5-pqrs.md, M5-3; migration 0119 tentative, ex-0085) -----
// Append-only: the app role has SELECT and INSERT only, and the migration blocks UPDATE and DELETE for every role.
// Write rows only through apps/api/src/modules/operations/store.ts inside withTenantContext.
export const pqrsEvent = pgTable(
  "pqrs_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    seq: bigint("seq", { mode: "bigint" }).generatedAlwaysAsIdentity().notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    pqrsId: text("pqrs_id").notNull(),
    kind: text("kind").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    actorUserId: text("actor_user_id").notNull(),
    detail: jsonb("detail").notNull().default({}),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "pqrs_event_pqrs_fk",
      columns: [t.copropertyId, t.pqrsId],
      foreignColumns: [pqrs.copropertyId, pqrs.id],
    }).onDelete("restrict"),
    index("pqrs_event_case_idx").on(t.copropertyId, t.pqrsId, t.seq),
    check(
      "pqrs_event_kind_check",
      sql`${t.kind} in ('created', 'status_changed', 'assigned', 'escalated', 'answered')`,
    ),
    check(
      "pqrs_event_status_check",
      sql`(${t.fromStatus} is null or ${t.fromStatus} in ('open', 'in_progress', 'closed')) and (${t.toStatus} is null or ${t.toStatus} in ('open', 'in_progress', 'closed'))`,
    ),
    check("pqrs_event_detail_check", sql`jsonb_typeof(${t.detail}) = 'object'`),
    copropertyIsolation("pqrs_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M25 convivencia persistence (migration 0120). Case state is split across these tables; see convivencia-pg-repository.ts.
export const convivenciaCase = pgTable(
  "convivencia_case",
  {
    id: uuid("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    affectedUnitId: uuid("affected_unit_id").notNull(),
    origin: text("origin").notNull(),
    originRef: text("origin_ref"),
    typeCode: text("type_code").notNull(),
    descargosBusinessDays: integer("descargos_business_days").notNull(),
    appealBusinessDays: integer("appeal_business_days").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
    status: text("status").notNull(),
    outcome: text("outcome"),
    version: integer("version").notNull(),
  },
  (t) => [
    primaryKey({ name: "convivencia_case_pkey", columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "convivencia_case_affected_unit_fk",
      columns: [t.affectedUnitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }),
    check("convivencia_case_origin_check", sql`${t.origin} in ('pqrs', 'porteria', 'incidente', 'manual', 'reserva')`),
    check("convivencia_case_origin_ref_check", sql`${t.origin} <> 'pqrs' or ${t.originRef} is not null`),
    check(
      "convivencia_case_status_check",
      sql`${t.status} in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')`,
    ),
    check("convivencia_case_outcome_check", sql`${t.outcome} is null or ${t.outcome} in ('sanctioned', 'archived')`),
    check("convivencia_case_outcome_closed_check", sql`(${t.status} = 'closed') = (${t.outcome} is not null)`),
    check(
      "convivencia_case_terms_check",
      sql`${t.descargosBusinessDays} >= 1 and ${t.appealBusinessDays} >= 1`,
    ),
    check("convivencia_case_version_check", sql`${t.version} >= 1`),
    check("convivencia_case_type_check", sql`length(btrim(${t.typeCode})) > 0`),
    copropertyIsolation("convivencia_case_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const convivenciaHearing = pgTable(
  "convivencia_hearing",
  {
    caseId: uuid("case_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    noticeDeliveredAt: timestamp("notice_delivered_at", { withTimezone: true }),
    noticeFacts: text("notice_facts"),
    noticeNorm: text("notice_norm"),
    descargosDeadline: timestamp("descargos_deadline", { withTimezone: true }),
    committeeActId: text("committee_act_id"),
    committeeRecordedAt: timestamp("committee_recorded_at", { withTimezone: true }),
    committeeRecommendation: text("committee_recommendation"),
    appealFiledAt: timestamp("appeal_filed_at", { withTimezone: true }),
    appealGrounds: text("appeal_grounds"),
    appealResolution: text("appeal_resolution"),
  },
  (t) => [
    primaryKey({ name: "convivencia_hearing_pkey", columns: [t.copropertyId, t.caseId] }),
    foreignKey({
      name: "convivencia_hearing_case_fk",
      columns: [t.copropertyId, t.caseId],
      foreignColumns: [convivenciaCase.copropertyId, convivenciaCase.id],
    }),
    check(
      "convivencia_hearing_notice_check",
      sql`(${t.noticeDeliveredAt} is null) = (${t.noticeFacts} is null) and (${t.noticeDeliveredAt} is null) = (${t.noticeNorm} is null) and (${t.noticeDeliveredAt} is null) = (${t.descargosDeadline} is null)`,
    ),
    check(
      "convivencia_hearing_committee_check",
      sql`(${t.committeeActId} is null) = (${t.committeeRecordedAt} is null) and (${t.committeeActId} is null) = (${t.committeeRecommendation} is null)`,
    ),
    check(
      "convivencia_hearing_recommendation_check",
      sql`${t.committeeRecommendation} is null or ${t.committeeRecommendation} in ('amonestacion', 'restriccion', 'multa', 'archive')`,
    ),
    check("convivencia_hearing_appeal_check", sql`(${t.appealFiledAt} is null) = (${t.appealGrounds} is null)`),
    check(
      "convivencia_hearing_resolution_check",
      sql`${t.appealResolution} is null or ${t.appealResolution} in ('confirm', 'revoke')`,
    ),
    copropertyIsolation("convivencia_hearing_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const convivenciaDescargo = pgTable(
  "convivencia_descargo",
  {
    caseId: uuid("case_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    seq: integer("seq").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull(),
    text: text("text").notNull(),
    attachmentRefs: jsonb("attachment_refs").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  },
  (t) => [
    primaryKey({ name: "convivencia_descargo_pkey", columns: [t.copropertyId, t.caseId, t.seq] }),
    foreignKey({
      name: "convivencia_descargo_case_fk",
      columns: [t.copropertyId, t.caseId],
      foreignColumns: [convivenciaCase.copropertyId, convivenciaCase.id],
    }),
    check("convivencia_descargo_seq_check", sql`${t.seq} >= 1`),
    check("convivencia_descargo_text_check", sql`length(btrim(${t.text})) > 0`),
    check("convivencia_descargo_refs_check", sql`jsonb_typeof(${t.attachmentRefs}) = 'array'`),
    copropertyIsolation("convivencia_descargo_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const convivenciaSanction = pgTable(
  "convivencia_sanction",
  {
    caseId: uuid("case_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    motivation: text("motivation").notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }).notNull(),
    noticeDeliveredAt: timestamp("notice_delivered_at", { withTimezone: true }).notNull(),
    appealDeadline: timestamp("appeal_deadline", { withTimezone: true }),
    asambleaActaId: text("asamblea_acta_id"),
    amountMinor: bigint("amount_minor", { mode: "bigint" }),
    monthlyDuesMinor: bigint("monthly_dues_minor", { mode: "bigint" }),
    fineCapMonthlyDues: integer("fine_cap_monthly_dues"),
  },
  (t) => [
    primaryKey({ name: "convivencia_sanction_pkey", columns: [t.copropertyId, t.caseId] }),
    foreignKey({
      name: "convivencia_sanction_case_fk",
      columns: [t.copropertyId, t.caseId],
      foreignColumns: [convivenciaCase.copropertyId, convivenciaCase.id],
    }),
    check(
      "convivencia_sanction_kind_check",
      sql`${t.kind} in ('amonestacion', 'restriccion', 'multa', 'archive')`,
    ),
    check("convivencia_sanction_motivation_check", sql`length(btrim(${t.motivation})) > 0`),
    check("convivencia_sanction_notice_order_check", sql`${t.noticeDeliveredAt} <= ${t.decidedAt}`),
    check(
      "convivencia_sanction_appeal_check",
      sql`(${t.kind} = 'archive') = (${t.appealDeadline} is null)`,
    ),
    check(
      "convivencia_sanction_fine_check",
      sql`${t.kind} <> 'multa' or (
        ${t.asambleaActaId} is not null
        and length(btrim(${t.asambleaActaId})) > 0
        and ${t.amountMinor} > 0
        and ${t.monthlyDuesMinor} > 0
        and ${t.fineCapMonthlyDues} is not null
        and ${t.fineCapMonthlyDues} >= 1
        and ${t.amountMinor} <= ${t.fineCapMonthlyDues}::bigint * ${t.monthlyDuesMinor}
      )`,
    ),
    check(
      "convivencia_sanction_non_fine_check",
      sql`${t.kind} = 'multa' or (${t.amountMinor} is null and ${t.monthlyDuesMinor} is null and ${t.asambleaActaId} is null)`,
    ),
    copropertyIsolation("convivencia_sanction_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const convivenciaEvent = pgTable(
  "convivencia_event",
  {
    caseId: uuid("case_id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    seq: integer("seq").notNull(),
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    actorRole: text("actor_role").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ name: "convivencia_event_pkey", columns: [t.copropertyId, t.caseId, t.seq] }),
    foreignKey({
      name: "convivencia_event_case_fk",
      columns: [t.copropertyId, t.caseId],
      foreignColumns: [convivenciaCase.copropertyId, convivenciaCase.id],
    }),
    check("convivencia_event_seq_check", sql`${t.seq} >= 1`),
    check(
      "convivencia_event_action_check",
      sql`${t.action} in ('open', 'notify', 'submit_descargos', 'record_committee', 'decide', 'appeal', 'resolve_appeal', 'close')`,
    ),
    check(
      "convivencia_event_from_status_check",
      sql`${t.fromStatus} is null or ${t.fromStatus} in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')`,
    ),
    check(
      "convivencia_event_to_status_check",
      sql`${t.toStatus} in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')`,
    ),
    check(
      "convivencia_event_actor_check",
      sql`${t.actorRole} in ('admin_ph', 'comite_miembro', 'comite_presidente', 'consejo', 'afectado', 'porteria')`,
    ),
    copropertyIsolation("convivencia_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M33 SAC: append-only history of one ticket (migration 0121). The trigger rejects UPDATE and DELETE for every role.
export const sacTicketEvent = pgTable(
  "sac_ticket_event",
  {
    seq: bigint("seq", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    ticketId: text("ticket_id").notNull(),
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    tierFrom: text("tier_from"),
    tierTo: text("tier_to"),
    actorUserId: text("actor_user_id").notNull(),
    payload: jsonb("payload").notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      name: "sac_ticket_event_ticket_fk",
      columns: [t.copropertyId, t.ticketId],
      foreignColumns: [sacTicket.copropertyId, sacTicket.id],
    }).onDelete("restrict"),
    index("sac_ticket_event_ticket_idx").on(t.copropertyId, t.ticketId, t.seq),
    check(
      "sac_ticket_event_action_check",
      sql`${t.action} in ('open', 'status', 'assign', 'comment', 'priority', 'escalate')`,
    ),
    copropertyIsolation("sac_ticket_event_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Platform defaults (coproperty_id NULL) are read by a tenant inside its own transaction; a coproperty row overrides them
// for itself (RN-6, D-9). Without a tenant context the predicate reads no row (fail closed, as every tenant table).
// Only the owner connection writes the defaults: the app role has a SELECT grant and the WITH CHECK refuses NULL.
const defaultOrOwnCoproperty = (name: string, column: PgColumn) =>
  pgPolicy(name, {
    as: "permissive",
    for: "all",
    to: "gestiaph_app",
    using: sql`(${column} is null and ${currentCoproperty} is not null) or ${column} = ${currentCoproperty}`,
    withCheck: sql`${column} = ${currentCoproperty}`,
  });

export const sacSlaPolicy = pgTable(
  "sac_sla_policy",
  {
    id: text("id").primaryKey(),
    copropertyId: uuid("coproperty_id").references(() => coproperties.id, { onDelete: "restrict" }),
    tier: text("tier").notNull(),
    priority: text("priority").notNull(),
    countryCode: text("country_code").notNull().default("CO"),
    firstResponseMinutes: integer("first_response_minutes").notNull(),
    resolutionMinutes: integer("resolution_minutes"),
    calendar: jsonb("calendar"),
  },
  (t) => [
    check("sac_sla_policy_tier_check", sql`${t.tier} in ('L0', 'L1', 'L2')`),
    check("sac_sla_policy_priority_check", sql`${t.priority} in ('P0', 'P1', 'P2', 'P3')`),
    check(
      "sac_sla_policy_minutes_check",
      sql`${t.firstResponseMinutes} >= 0 and (${t.resolutionMinutes} is null or ${t.resolutionMinutes} >= 0)`,
    ),
    unique("sac_sla_policy_scope_key")
      .on(t.copropertyId, t.tier, t.priority, t.countryCode)
      .nullsNotDistinct(),
    defaultOrOwnCoproperty("sac_sla_policy_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const sacCategory = pgTable(
  "sac_category",
  {
    id: text("id").primaryKey(),
    copropertyId: uuid("coproperty_id").references(() => coproperties.id, { onDelete: "restrict" }),
    tier: text("tier").notNull(),
    key: text("key").notNull(),
    labelKey: text("label_key").notNull(),
    countryCode: text("country_code").notNull().default("CO"),
    escalableToL0: boolean("escalable_to_l0").notNull().default(false),
  },
  (t) => [
    check("sac_category_tier_check", sql`${t.tier} in ('L0', 'L1', 'L2')`),
    unique("sac_category_scope_key")
      .on(t.copropertyId, t.tier, t.key, t.countryCode)
      .nullsNotDistinct(),
    defaultOrOwnCoproperty("sac_category_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// M4 paquetería (migration 0123). Custody state lives here; the transition rules are in modules/operations/parcel-policy.ts.
// unit_id is the composite FK to unit(id, coproperty_id). recipient_unit is the label the portería types.
// delivered_to_person is personal data: it is never copied into parcel_event or any event payload (RN-9).
export const parcel = pgTable(
  "parcel",
  {
    id: text("id").notNull(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    recipientUnit: text("recipient_unit").notNull(),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    unitId: uuid("unit_id"),
    carrier: text("carrier"),
    tracking: text("tracking"),
    status: text("status").notNull().default("received"),
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    deliveredToPerson: text("delivered_to_person"),
    deliveryProofMethod: text("delivery_proof_method"),
    signatureRef: text("signature_ref"),
    otpHash: text("otp_hash"),
    otpExpiresAt: timestamp("otp_expires_at", { withTimezone: true }),
    otpAttempts: integer("otp_attempts").notNull().default(0),
    clientEventId: uuid("client_event_id"),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.id] }),
    foreignKey({
      name: "parcel_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }),
    unique("parcel_client_event_unique").on(t.copropertyId, t.clientEventId),
    index("parcel_unit_status_idx").on(t.copropertyId, t.unitId, t.status),
    index("parcel_status_received_idx").on(t.copropertyId, t.status, t.receivedAt),
    check("parcel_status_check", sql`${t.status} in ('received', 'notified', 'delivered', 'returned')`),
    check(
      "parcel_delivery_proof_method_check",
      sql`${t.deliveryProofMethod} is null or ${t.deliveryProofMethod} in ('otp', 'signature')`,
    ),
    check(
      "parcel_delivered_proof_check",
      sql`${t.status} <> 'delivered' or (${t.deliveredAt} is not null and ${t.deliveredToPerson} is not null and ${t.deliveryProofMethod} is not null)`,
    ),
    check(
      "parcel_signature_ref_check",
      sql`(${t.signatureRef} is null or ${t.deliveryProofMethod} = 'signature') and (${t.status} <> 'delivered' or ${t.deliveryProofMethod} <> 'signature' or ${t.signatureRef} is not null)`,
    ),
    check("parcel_otp_pair_check", sql`(${t.otpHash} is null) = (${t.otpExpiresAt} is null)`),
    check("parcel_otp_required_check", sql`${t.status} = 'received' or ${t.otpHash} is not null`),
    check("parcel_otp_attempts_check", sql`${t.otpAttempts} >= 0`),
    copropertyIsolation("parcel_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

// Append-only custody history (migration 0123). UPDATE and DELETE are refused by trigger for every role.
// No FK to parcel: the ledger outlives its row and a cascade would hit the trigger.
export const parcelEvent = pgTable(
  "parcel_event",
  {
    seq: bigint("seq", { mode: "bigint" }).primaryKey().generatedAlwaysAsIdentity(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    parcelId: text("parcel_id").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    clientEventId: uuid("client_event_id"),
    reason: text("reason"),
  },
  (t) => [
    index("parcel_event_parcel_idx").on(t.copropertyId, t.parcelId, t.seq),
    unique("parcel_event_client_event_unique").on(t.copropertyId, t.clientEventId),
    check("parcel_event_to_status_check", sql`${t.toStatus} in ('received', 'notified', 'delivered', 'returned')`),
    check(
      "parcel_event_from_status_check",
      sql`${t.fromStatus} is null or ${t.fromStatus} in ('received', 'notified', 'delivered', 'returned')`,
    ),
    check(
      "parcel_event_reason_check",
      sql`${t.reason} is null or ${t.reason} in ('plazo_vencido', 'rechazo', 'otro')`,
    ),
    check(
      "parcel_event_return_reason_check",
      sql`(${t.toStatus} = 'returned') = (${t.reason} is not null)`,
    ),
  ],
).enableRLS();/** Per-tenant data keys for the visitor document, wrapped by the master key from env (never stored in clear). */
export const visitorDocKey = pgTable(
  "visitor_doc_key",
  {
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    keyVersion: integer("key_version").notNull(),
    // Random 16-hex id; the document envelope names it so rotation can pick the key (migration 0124).
    keyId: text("key_id").notNull(),
    wrappedDek: bytea("wrapped_dek").notNull(),
    wrappedBlindKey: bytea("wrapped_blind_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.copropertyId, t.keyVersion] }),
    unique("visitor_doc_key_id_unique").on(t.copropertyId, t.keyId),
    check("visitor_doc_key_version_check", sql`${t.keyVersion} >= 1`),
    check("visitor_doc_key_id_check", sql`${t.keyId} ~ '^[0-9a-f]{16}$'`),
    copropertyIsolation("visitor_doc_key_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const visits = pgTable(
  "visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    unitId: uuid("unit_id").notNull(),
    hostUserId: text("host_user_id"),
    // Null only after the retention purge (purged_at set). See migration 0124.
    visitorName: text("visitor_name"),
    kind: text("kind").notNull(),
    status: text("status").notNull(),
    validFrom: timestamp("valid_from", { withTimezone: true }).notNull(),
    validTo: timestamp("valid_to", { withTimezone: true }).notNull(),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedOutAt: timestamp("checked_out_at", { withTimezone: true }),
    clientEventId: uuid("client_event_id"),
    purgedAt: timestamp("purged_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("visits_id_coproperty_unique").on(t.id, t.copropertyId),
    unique("visits_client_event_unique").on(t.copropertyId, t.clientEventId),
    index("visits_status_valid_to_idx").on(t.copropertyId, t.status, t.validTo),
    foreignKey({
      name: "visits_unit_fk",
      columns: [t.unitId, t.copropertyId],
      foreignColumns: [units.id, units.copropertyId],
    }).onDelete("restrict"),
    check("visits_range_check", sql`${t.validFrom} < ${t.validTo}`),
    check("visits_kind_check", sql`${t.kind} in ('pre_registered', 'walk_in')`),
    check("visits_status_check", sql`${t.status} in ('planned', 'checked_in', 'checked_out', 'expired', 'revoked')`),
    check("visits_name_check", sql`${t.visitorName} is not null or ${t.purgedAt} is not null`),
    check("visits_purge_check", sql`${t.purgedAt} is null or ${t.visitorName} is null`),
    copropertyIsolation("visits_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const visitEvents = pgTable(
  "visit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    visitId: uuid("visit_id").notNull(),
    type: text("type").notNull(),
    actorUserId: text("actor_user_id"),
    reason: text("reason"),
    clientEventId: uuid("client_event_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("visit_events_client_event_unique").on(t.copropertyId, t.clientEventId),
    index("visit_events_visit_idx").on(t.copropertyId, t.visitId),
    foreignKey({
      name: "visit_events_visit_fk",
      columns: [t.visitId, t.copropertyId],
      foreignColumns: [visits.id, visits.copropertyId],
    }).onDelete("restrict"),
    check(
      "visit_events_type_check",
      sql`${t.type} in ('created', 'checked_in', 'checked_out', 'revoked', 'expired', 'escalated', 'remote_unlock')`,
    ),
    check(
      "visit_events_reason_required_check",
      sql`${t.type} not in ('revoked', 'remote_unlock') or ${t.reason} is not null`,
    ),
    check(
      "visit_events_reason_code_check",
      sql`${t.reason} is null or ${t.reason} in ('security_incident', 'resident_request', 'visit_cancelled', 'credential_lost', 'technical_fault', 'emergency_access', 'administrative_decision', 'other')`,
    ),
    copropertyIsolation("visit_events_tenant_isolation", t.copropertyId),
  ],
).enableRLS();

export const accessCodes = pgTable(
  "access_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    copropertyId: uuid("coproperty_id").notNull().references(() => coproperties.id, { onDelete: "restrict" }),
    countryCode: char("country_code", { length: 2 }).notNull(),
    visitId: uuid("visit_id").notNull(),
    codeHash: bytea("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    unique("access_codes_code_unique").on(t.copropertyId, t.codeHash),
    foreignKey({
      name: "access_codes_visit_fk",
      columns: [t.visitId, t.copropertyId],
      foreignColumns: [visits.id, visits.copropertyId],
    }).onDelete("restrict"),
    check("access_codes_country_check", sql`${t.countryCode} ~ '^[A-Z]{2}$'`),
    check("access_codes_expiry_check", sql`${t.expiresAt} > ${t.createdAt}`),
    copropertyIsolation("access_codes_tenant_isolation", t.copropertyId),
  ],
).enableRLS();


/**
 * Preferências pessoais da conta (ADR-055 seção 9.1, fatia 1; issue #962). Pertence ao usuário, não ao condomínio:
 * por isso não tem coproperty_id (mesmo modelo de vendor_accounts). Self-only: a linha é do próprio auth user.
 */
export const userPreferences = pgTable(
  "user_preferences",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    idioma: text("idioma").notNull().default("es-CO"),
    atajoEnvio: text("atajo_envio").notNull().default("enter"),
    sonido: boolean("sonido").notNull().default(true),
    notificaciones: boolean("notificaciones").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    check("user_preferences_idioma_check", sql`${t.idioma} in ('es-CO')`),
    check("user_preferences_atajo_check", sql`${t.atajoEnvio} in ('enter', 'ctrl-enter')`),
    pgPolicy("user_preferences_self", {
      as: "permissive",
      for: "all",
      to: "gestiaph_app",
      using: sql`${t.userId} = ${currentUser}`,
      withCheck: sql`${t.userId} = ${currentUser}`,
    }),
  ],
).enableRLS();
