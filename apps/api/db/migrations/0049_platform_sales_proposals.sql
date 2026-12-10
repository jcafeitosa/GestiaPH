-- M61 follow-up (L0): proposals and full contact reveal with audit.
-- A proposal is priced before a won opportunity exists, so it hangs off the lead and
-- opportunity_id becomes optional (it is set when the lead is won).
-- Contact reveal writes an append-only audit row for every unmasked read (T-5).
ALTER TABLE "platform_proposal" ADD COLUMN "lead_id" uuid REFERENCES "platform_lead"("id");--> statement-breakpoint
ALTER TABLE "platform_proposal" ADD COLUMN "plan_code" text;--> statement-breakpoint
ALTER TABLE "platform_proposal" ADD COLUMN "amount_cents" bigint;--> statement-breakpoint
ALTER TABLE "platform_proposal" ALTER COLUMN "opportunity_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_proposal" ADD CONSTRAINT "platform_proposal_plan_check" CHECK ("plan_code" is null or "plan_code" in ('basic', 'pro'));--> statement-breakpoint
ALTER TABLE "platform_proposal" ADD CONSTRAINT "platform_proposal_amount_check" CHECK ("amount_cents" is null or "amount_cents" >= 0);--> statement-breakpoint
ALTER TABLE "platform_proposal" ADD CONSTRAINT "platform_proposal_lead_or_opportunity_check" CHECK ("lead_id" is not null or "opportunity_id" is not null);--> statement-breakpoint
CREATE UNIQUE INDEX "platform_proposal_lead_version_unique" ON "platform_proposal" ("lead_id", "version") WHERE "lead_id" is not null;--> statement-breakpoint
-- Sales moves a proposal draft -> sent -> accepted|rejected. Rows are never deleted.
GRANT UPDATE ON "platform_proposal" TO gestiaph_app;--> statement-breakpoint
CREATE POLICY "platform_proposal_sales_update" ON "platform_proposal" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
-- Every unmasked contact read is recorded: who, which lead, and why.
CREATE TABLE "platform_lead_contact_reveal" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "lead_id" uuid NOT NULL REFERENCES "platform_lead"("id"),
  "actor_id" text NOT NULL,
  "reason" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_lead_contact_reveal_reason_check" CHECK (char_length(btrim("reason")) between 10 and 500)
);--> statement-breakpoint
ALTER TABLE "platform_lead_contact_reveal" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead_contact_reveal" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_lead_contact_reveal_sales_insert" ON "platform_lead_contact_reveal" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_sales'));--> statement-breakpoint
CREATE POLICY "platform_lead_contact_reveal_operator_select" ON "platform_lead_contact_reveal" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_lead_contact_reveal_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: % is immutable', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_lead_contact_reveal_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_lead_contact_reveal" FOR EACH STATEMENT EXECUTE FUNCTION "platform_lead_contact_reveal_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_lead_contact_reveal" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_lead_contact_reveal" FROM gestiaph_app;
