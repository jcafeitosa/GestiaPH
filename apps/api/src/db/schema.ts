import { pgTable, uuid, text, timestamp } from "drizzle-orm/pg-core";

export const managementCompanies = pgTable("management_companies", {
  id: uuid("id").primaryKey().defaultRandom(),
  legalName: text("legal_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const coproperties = pgTable("coproperties", {
  id: uuid("id").primaryKey().defaultRandom(),
  managementCompanyId: uuid("management_company_id")
    .notNull()
    .references(() => managementCompanies.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const memberships = pgTable("memberships", {
  userId: uuid("user_id").notNull(),
  copropertyId: uuid("coproperty_id")
    .notNull()
    .references(() => coproperties.id, { onDelete: "cascade" }),
  managementCompanyId: uuid("management_company_id")
    .notNull()
    .references(() => managementCompanies.id, { onDelete: "cascade" }),
  roles: text("roles").array().notNull(),
}, (table) => ({
  pk: { columns: [table.userId, table.copropertyId] },
}));

export type ManagementCompany = typeof managementCompanies.$inferSelect;
export type Coproperty = typeof coproperties.$inferSelect;
export type Membership = typeof memberships.$inferSelect;

export * from "./auth-schema.ts";