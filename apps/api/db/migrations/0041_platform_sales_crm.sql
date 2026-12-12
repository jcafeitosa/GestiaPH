-- M61 Ventas y CRM (L0): B2B leads, opportunities, proposals and the won handoff to M59 and M62.
-- Platform data only. Lead rows hold B2B contact PII (commercial contact of a management company), never tenant fields.
-- Role platform_sales (D-2) joins the L0 grant list.
ALTER TABLE "platform_role_grant" DROP CONSTRAINT "platform_role_grant_role_check";--> statement-breakpoint
ALTER TABLE "platform_role_grant" ADD CONSTRAINT "platform_role_grant_role_check" CHECK ("platform_role_grant"."role" in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance', 'platform_sales'));--> statement-breakpoint
CREATE TABLE "platform_lead" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "company_name" text NOT NULL,
  "contact_name" text NOT NULL,
  "contact_email" text NOT NULL,
  "contact_phone" text,
  "source" text NOT NULL,
  "stage" text DEFAULT 'new' NOT NULL,
  "owner_id" text NOT NULL,
  "country_code" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_lead_company_check" CHECK (char_length(btrim("company_name")) between 2 and 200),
  CONSTRAINT "platform_lead_stage_check" CHECK ("stage" in ('new', 'qualified', 'proposal', 'won', 'lost')),
  CONSTRAINT "platform_lead_source_check" CHECK ("source" in ('referral', 'website', 'partner', 'event', 'other')),
  CONSTRAINT "platform_lead_country_check" CHECK ("country_code" ~ '^[A-Z]{2}$'),
  CONSTRAINT "platform_lead_contact_company_unique" UNIQUE ("contact_email", "company_name")
);--> statement-breakpoint
CREATE INDEX "platform_lead_stage_owner_idx" ON "platform_lead" ("stage", "owner_id");--> statement-breakpoint
CREATE TABLE "platform_opportunity" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "lead_id" uuid NOT NULL REFERENCES "platform_lead"("id"),
  "plan_code" text NOT NULL,
  "amount_cents" bigint,
  "stage" text DEFAULT 'open' NOT NULL,
  "expected_close" date,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_opportunity_plan_check" CHECK ("plan_code" in ('basic', 'pro')),
  CONSTRAINT "platform_opportunity_amount_check" CHECK ("amount_cents" is null or "amount_cents" >= 0),
  CONSTRAINT "platform_opportunity_stage_check" CHECK ("stage" in ('open', 'won', 'lost'))
);--> statement-breakpoint
CREATE TABLE "platform_proposal" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "opportunity_id" uuid NOT NULL REFERENCES "platform_opportunity"("id"),
  "version" integer NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "sent_at" timestamp with time zone,
  "accepted_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_proposal_version_check" CHECK ("version" >= 1),
  CONSTRAINT "platform_proposal_status_check" CHECK ("status" in ('draft', 'sent', 'accepted', 'rejected')),
  CONSTRAINT "platform_proposal_version_unique" UNIQUE ("opportunity_id", "version")
);--> statement-breakpoint
-- Platform event outbox for platform.* topics (M61 platform.lead.won). Insert-only here; the relay comes with M62.
CREATE TABLE "platform_outbox_event" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "topic" text NOT NULL,
  "payload" jsonb NOT NULL,
  "actor_id" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_outbox_event_topic_check" CHECK ("topic" like 'platform.%')
);--> statement-breakpoint
-- M59 handoff: a won lead creates a provisioning account before a tenant exists, so ref_id is optional until M62 links it.
ALTER TABLE "platform_client_account" DROP CONSTRAINT "platform_client_account_status_check";--> statement-breakpoint
ALTER TABLE "platform_client_account" ADD CONSTRAINT "platform_client_account_status_check" CHECK ("status" in ('provisioning', 'active', 'suspended', 'closing', 'closed'));--> statement-breakpoint
ALTER TABLE "platform_client_account" ALTER COLUMN "ref_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_lead" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_opportunity" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_opportunity" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_proposal" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_proposal" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_outbox_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_outbox_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Pipeline read: sales, operator and finance (M61 section 3).
CREATE POLICY "platform_lead_pipeline_select" ON "platform_lead" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator', 'platform_finance')));--> statement-breakpoint
CREATE POLICY "platform_lead_create" ON "platform_lead" AS PERMISSIVE FOR INSERT TO public WITH CHECK (owner_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator')));--> statement-breakpoint
CREATE POLICY "platform_lead_sales_update" ON "platform_lead" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
CREATE POLICY "platform_opportunity_pipeline_select" ON "platform_opportunity" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator', 'platform_finance')));--> statement-breakpoint
CREATE POLICY "platform_opportunity_sales_insert" ON "platform_opportunity" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
CREATE POLICY "platform_proposal_pipeline_select" ON "platform_proposal" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator', 'platform_finance')));--> statement-breakpoint
CREATE POLICY "platform_proposal_sales_insert" ON "platform_proposal" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
CREATE POLICY "platform_outbox_event_operator_select" ON "platform_outbox_event" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_outbox_event_sales_insert" ON "platform_outbox_event" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
-- A won lead opens a provisioning account in M59 (RN-2). Only the sales role may insert that state.
CREATE POLICY "platform_client_account_sales_provision" ON "platform_client_account" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("status" = 'provisioning' and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
-- Outbox is append-only for every role including the owner (statement-level, as platform_account_status_history).
CREATE OR REPLACE FUNCTION "platform_outbox_event_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'platform_outbox_event is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_outbox_event_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_outbox_event" FOR EACH STATEMENT EXECUTE FUNCTION "platform_outbox_event_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_lead" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_opportunity" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_proposal" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_outbox_event" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_outbox_event" FROM gestiaph_app;
