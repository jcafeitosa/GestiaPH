-- M61 public pilot-lead intake (CMO request). The marketing site submits a lead without a platform session.
-- Nothing here opens a general write path: the lead INSERT policy only accepts a row that is unassigned,
-- in stage 'new', with source 'pilot_form', and only while the handler has set app.platform_intake = 'pilot_form'.
-- Ley 1581 consent (text and version) is stored with the lead and never rewritten. Rate limiting is per IP hash.
ALTER TABLE "platform_lead" ALTER COLUMN "owner_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_lead" DROP CONSTRAINT "platform_lead_source_check";--> statement-breakpoint
ALTER TABLE "platform_lead" ADD CONSTRAINT "platform_lead_source_check" CHECK ("source" in ('referral', 'website', 'partner', 'event', 'other', 'pilot_form'));--> statement-breakpoint
CREATE POLICY "platform_lead_pilot_intake" ON "platform_lead" AS PERMISSIVE FOR INSERT TO public WITH CHECK (
  current_setting('app.platform_intake', true) = 'pilot_form'
  and "platform_lead"."source" = 'pilot_form'
  and "platform_lead"."stage" = 'new'
  and "platform_lead"."owner_id" is null
);--> statement-breakpoint
-- INSERT ... RETURNING needs the row to pass a SELECT policy too. Same marker, same narrow row shape.
CREATE POLICY "platform_lead_pilot_intake_select" ON "platform_lead" AS PERMISSIVE FOR SELECT TO public USING (
  current_setting('app.platform_intake', true) = 'pilot_form'
  and "platform_lead"."source" = 'pilot_form'
  and "platform_lead"."stage" = 'new'
  and "platform_lead"."owner_id" is null
);--> statement-breakpoint
CREATE TABLE "platform_lead_consent" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "lead_id" uuid NOT NULL REFERENCES "platform_lead"("id"),
  "consent_text" text NOT NULL,
  "consent_version" text NOT NULL,
  "coproperty_count" integer NOT NULL,
  "ip_hash" text NOT NULL,
  "accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_lead_consent_text_check" CHECK (char_length("consent_text") between 10 and 4000),
  CONSTRAINT "platform_lead_consent_version_check" CHECK (char_length("consent_version") between 1 and 32),
  CONSTRAINT "platform_lead_consent_count_check" CHECK ("coproperty_count" between 1 and 100000),
  CONSTRAINT "platform_lead_consent_lead_unique" UNIQUE ("lead_id")
);--> statement-breakpoint
ALTER TABLE "platform_lead_consent" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_lead_consent" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_lead_consent_pilot_insert" ON "platform_lead_consent" AS PERMISSIVE FOR INSERT TO public WITH CHECK (current_setting('app.platform_intake', true) = 'pilot_form');--> statement-breakpoint
CREATE POLICY "platform_lead_consent_l0_select" ON "platform_lead_consent" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_sales', 'platform_operator', 'platform_compliance')));--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_lead_consent_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: % is immutable', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_lead_consent_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_lead_consent" FOR EACH STATEMENT EXECUTE FUNCTION "platform_lead_consent_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_lead_consent" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_lead_consent" FROM gestiaph_app;--> statement-breakpoint
-- Per-IP-hash counters for the public form. Only a salted hash is stored, never the address.
CREATE TABLE "platform_intake_rate" (
  "bucket" text PRIMARY KEY NOT NULL,
  "window_start" timestamp with time zone DEFAULT now() NOT NULL,
  "hits" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
ALTER TABLE "platform_intake_rate" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_intake_rate" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_intake_rate_pilot" ON "platform_intake_rate" AS PERMISSIVE FOR ALL TO public USING (current_setting('app.platform_intake', true) = 'pilot_form') WITH CHECK (current_setting('app.platform_intake', true) = 'pilot_form');--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_intake_rate" TO gestiaph_app;
