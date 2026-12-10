-- M63 Operaciones de plataforma (L0): incidents with owner and timeline, feature flags with change log, job runs.
-- Platform data only. Titles and notes carry no tenant data and no PII (RN-3); error codes are closed codes, never free text.
CREATE TABLE "platform_incident" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "severity" text NOT NULL,
  "title" text NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "owner_id" text,
  "root_cause" text,
  "opened_by" text NOT NULL,
  "opened_at" timestamp with time zone DEFAULT now() NOT NULL,
  "resolved_at" timestamp with time zone,
  CONSTRAINT "platform_incident_severity_check" CHECK ("severity" in ('sev1', 'sev2', 'sev3', 'sev4')),
  CONSTRAINT "platform_incident_status_check" CHECK ("status" in ('open', 'investigating', 'resolved')),
  CONSTRAINT "platform_incident_title_check" CHECK (char_length(btrim("title")) between 3 and 120),
  CONSTRAINT "platform_incident_owner_check" CHECK ("status" = 'open' or "owner_id" is not null),
  CONSTRAINT "platform_incident_resolved_check" CHECK ("status" <> 'resolved' or ("root_cause" is not null and char_length("root_cause") between 10 and 500))
);--> statement-breakpoint
CREATE TABLE "platform_incident_event" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "incident_id" uuid NOT NULL REFERENCES "platform_incident"("id"),
  "kind" text NOT NULL,
  "note" text,
  "actor_id" text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_incident_event_kind_check" CHECK ("kind" in ('opened', 'owner_set', 'status_changed'))
);--> statement-breakpoint
CREATE TABLE "platform_feature_flag" (
  "key" text PRIMARY KEY NOT NULL,
  "scope" text NOT NULL,
  "value" text NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "owner_id" text NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_feature_flag_key_check" CHECK ("key" ~ '^[a-z][a-z0-9_.]{2,63}$'),
  CONSTRAINT "platform_feature_flag_scope_check" CHECK ("scope" in ('global', 'tenant')),
  CONSTRAINT "platform_feature_flag_version_check" CHECK ("version" >= 1)
);--> statement-breakpoint
CREATE TABLE "platform_flag_change" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "flag_key" text NOT NULL REFERENCES "platform_feature_flag"("key"),
  "from_value" text NOT NULL,
  "to_value" text NOT NULL,
  "reason" text NOT NULL,
  "actor_id" text NOT NULL,
  "at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_flag_change_reason_check" CHECK (char_length("reason") between 10 and 500)
);--> statement-breakpoint
CREATE TABLE "platform_job_run" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "job_code" text NOT NULL,
  "status" text NOT NULL,
  "requested_by" text,
  "requested_at" timestamp with time zone DEFAULT now() NOT NULL,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone,
  "error_code" text,
  CONSTRAINT "platform_job_run_job_check" CHECK ("job_code" in ('retention_purge', 'counts_refresh', 'outbox_relay')),
  CONSTRAINT "platform_job_run_status_check" CHECK ("status" in ('queued', 'running', 'succeeded', 'failed')),
  CONSTRAINT "platform_job_run_error_check" CHECK ("error_code" is null or "error_code" ~ '^[a-z_]{1,40}$')
);--> statement-breakpoint
ALTER TABLE "platform_incident" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_incident" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_incident_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_incident_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_feature_flag" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_feature_flag" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_flag_change" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_flag_change" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_job_run" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_job_run" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Incidents: operator and support open and move them; compliance and support read the log (M63 section 3).
CREATE POLICY "platform_incident_read" ON "platform_incident" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_incident_open" ON "platform_incident" AS PERMISSIVE FOR INSERT TO public WITH CHECK (opened_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_incident_move" ON "platform_incident" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support'))) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_incident_event_read" ON "platform_incident_event" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_incident_event_write" ON "platform_incident_event" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
-- Flags: read by operator and support; only the operator changes them (M63 section 3).
CREATE POLICY "platform_feature_flag_operator_insert" ON "platform_feature_flag" AS PERMISSIVE FOR INSERT TO public WITH CHECK (owner_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_feature_flag_read" ON "platform_feature_flag" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_feature_flag_operator_update" ON "platform_feature_flag" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_flag_change_read" ON "platform_flag_change" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_flag_change_operator_insert" ON "platform_flag_change" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Jobs: operator requests a retry; operator, support read the status (M63 section 3).
CREATE POLICY "platform_job_run_read" ON "platform_job_run" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_job_run_operator_insert" ON "platform_job_run" AS PERMISSIVE FOR INSERT TO public WITH CHECK (requested_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Operator writes platform.incident.opened and platform.flag.changed to the outbox.
CREATE POLICY "platform_outbox_event_ops_insert" ON "platform_outbox_event" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
-- Append-only: the event log and the flag change log, for every role including the owner.
CREATE OR REPLACE FUNCTION "platform_ops_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table: % is immutable', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_incident_event_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_incident_event" FOR EACH STATEMENT EXECUTE FUNCTION "platform_ops_append_only"();--> statement-breakpoint
CREATE TRIGGER "platform_flag_change_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_flag_change" FOR EACH STATEMENT EXECUTE FUNCTION "platform_ops_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_incident" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_incident_event" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_incident_event" FROM gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_feature_flag" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_flag_change" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "platform_flag_change" FROM gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_job_run" TO gestiaph_app;
