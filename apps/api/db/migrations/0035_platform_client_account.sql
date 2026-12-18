-- M59 Administración de clientes (L0): the GestiaPH customer accounts (management companies and coproperties).
-- Platform data, not tenant data: ref_id points to the tenant row by id and copies no tenant field.
CREATE TABLE "platform_client_account" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "kind" text NOT NULL,
  "ref_id" uuid NOT NULL,
  "status" text DEFAULT 'active' NOT NULL,
  "plan_code" text NOT NULL,
  "country_code" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_client_account_kind_check" CHECK ("kind" in ('management_company', 'coproperty')),
  CONSTRAINT "platform_client_account_status_check" CHECK ("status" in ('active', 'suspended', 'closing', 'closed')),
  CONSTRAINT "platform_client_account_country_check" CHECK ("country_code" ~ '^[A-Z]{2}$'),
  CONSTRAINT "platform_client_account_kind_ref_unique" UNIQUE ("kind", "ref_id")
);--> statement-breakpoint
CREATE INDEX "platform_client_account_status_plan_idx" ON "platform_client_account" ("status", "plan_code");--> statement-breakpoint
CREATE TABLE "platform_account_status_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id"),
  "from_status" text NOT NULL,
  "to_status" text NOT NULL,
  "reason" text NOT NULL,
  "actor_id" text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_account_status_history_reason_check" CHECK (char_length("reason") between 10 and 500)
);--> statement-breakpoint
ALTER TABLE "platform_client_account" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_client_account" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_account_status_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_account_status_history" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Any L0 role may read the client list and the status history.
CREATE POLICY "platform_client_account_l0_select" ON "platform_client_account" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_client_account_operator_insert" ON "platform_client_account" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_client_account_operator_update" ON "platform_client_account" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_account_status_history_l0_select" ON "platform_account_status_history" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_account_status_history_operator_insert" ON "platform_account_status_history" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Append-only history, as platform_support_session.
CREATE OR REPLACE FUNCTION "platform_account_status_history_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'platform_account_status_history is append-only';
END;
$$;--> statement-breakpoint
-- Statement-level: fires even when RLS leaves no row visible to the UPDATE or DELETE, for every role including the owner.
CREATE TRIGGER "platform_account_status_history_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_account_status_history" FOR EACH STATEMENT EXECUTE FUNCTION "platform_account_status_history_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_client_account" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_account_status_history" FROM gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_account_status_history" TO gestiaph_app;
