-- M62 Onboarding de clientes (L0): provisioning runs for a GestiaPH client account (M59 `provisioning`).
-- Platform data only: runs, steps and checklist hold ids and codes, never tenant fields or free text (RN-4, log without PII).
CREATE TABLE "platform_onboarding_run" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id"),
  "status" text DEFAULT 'running' NOT NULL,
  "started_by" text NOT NULL,
  "idempotency_key" text NOT NULL,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "finished_at" timestamp with time zone,
  CONSTRAINT "platform_onboarding_run_status_check" CHECK ("status" in ('running', 'ready')),
  CONSTRAINT "platform_onboarding_run_key_check" CHECK (char_length("idempotency_key") between 8 and 128),
  CONSTRAINT "platform_onboarding_run_key_unique" UNIQUE ("idempotency_key")
);--> statement-breakpoint
-- One open run per account (RN-1): a second start while one runs gets 409.
CREATE UNIQUE INDEX "platform_onboarding_run_one_running" ON "platform_onboarding_run" ("account_id") WHERE "status" = 'running';--> statement-breakpoint
CREATE TABLE "platform_onboarding_step" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "run_id" uuid NOT NULL REFERENCES "platform_onboarding_run"("id"),
  "step_code" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "last_error_code" text,
  "idempotency_key" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_onboarding_step_code_check" CHECK ("step_code" in ('account_linked', 'tenant_created', 'admin_invited', 'units_imported', 'sedes_configured')),
  CONSTRAINT "platform_onboarding_step_status_check" CHECK ("status" in ('pending', 'running', 'done', 'failed')),
  CONSTRAINT "platform_onboarding_step_error_check" CHECK ("last_error_code" is null or "last_error_code" ~ '^[a-z_]{1,40}$'),
  CONSTRAINT "platform_onboarding_step_attempts_check" CHECK ("attempts" >= 0),
  CONSTRAINT "platform_onboarding_step_unique" UNIQUE ("run_id", "step_code")
);--> statement-breakpoint
CREATE TABLE "platform_onboarding_checklist" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "run_id" uuid NOT NULL REFERENCES "platform_onboarding_run"("id"),
  "item_code" text NOT NULL,
  "done_at" timestamp with time zone DEFAULT now() NOT NULL,
  "done_by" text NOT NULL,
  CONSTRAINT "platform_onboarding_checklist_item_check" CHECK ("item_code" in ('admin_accepted', 'units_checked', 'sedes_checked', 'go_live_reviewed')),
  CONSTRAINT "platform_onboarding_checklist_unique" UNIQUE ("run_id", "item_code")
);--> statement-breakpoint
ALTER TABLE "platform_onboarding_run" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_onboarding_run" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_onboarding_step" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_onboarding_step" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_onboarding_checklist" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_onboarding_checklist" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Operators read every run; support reads runs and checklists to follow up (M62 section 3).
CREATE POLICY "platform_onboarding_run_l0_select" ON "platform_onboarding_run" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_onboarding_run_operator_insert" ON "platform_onboarding_run" AS PERMISSIVE FOR INSERT TO public WITH CHECK (started_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_onboarding_run_operator_update" ON "platform_onboarding_run" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_onboarding_step_l0_select" ON "platform_onboarding_step" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_onboarding_step_operator_insert" ON "platform_onboarding_step" AS PERMISSIVE FOR INSERT TO public WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_onboarding_step_operator_update" ON "platform_onboarding_step" AS PERMISSIVE FOR UPDATE TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_onboarding_checklist_l0_select" ON "platform_onboarding_checklist" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support')));--> statement-breakpoint
CREATE POLICY "platform_onboarding_checklist_operator_insert" ON "platform_onboarding_checklist" AS PERMISSIVE FOR INSERT TO public WITH CHECK (done_by = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Ready event: the operator writes platform.onboarding.ready to the outbox (M62 section 7).
CREATE POLICY "platform_outbox_event_operator_insert" ON "platform_outbox_event" AS PERMISSIVE FOR INSERT TO public WITH CHECK (actor_id = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_onboarding_run" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "platform_onboarding_step" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_onboarding_checklist" TO gestiaph_app;
