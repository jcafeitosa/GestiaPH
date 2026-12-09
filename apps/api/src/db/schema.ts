import { pgTable, uuid, text, timestamp, primaryKey, pgPolicy, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { user } from "./auth-schema.ts";

// RLS: every tenant table is read/written only through a transaction that sets
// app.coproperty_id / app.management_company_id (see tenant/rls.ts). Unset => NULL => no rows.
const currentCoproperty = sql`current_setting('app.coproperty_id', true)::uuid`;
const currentManagementCompany = sql`current_setting('app.management_company_id', true)::uuid`;
const currentUser = sql`current_setting('app.user_id', true)`;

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
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    pgPolicy("coproperties_tenant_isolation", {
      as: "permissive",
      for: "all",
      to: "public",
      using: sql`${t.id} = ${currentCoproperty}`,
      withCheck: sql`${t.id} = ${currentCoproperty}`,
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
});

export type ManagementCompany = typeof managementCompanies.$inferSelect;
export type Coproperty = typeof coproperties.$inferSelect;
export type Membership = typeof memberships.$inferSelect;

export * from "./auth-schema.ts";
