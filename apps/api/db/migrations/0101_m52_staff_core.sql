-- M52 staff core (migration 0101; first in the migration queue per Julio decision 2026-12-11: #228, then #576 0102, #528 0103, #218 renumbers at its turn).
-- Tenant tables: coproperty_id + ENABLE/FORCE RLS + copropertyIsolation policy. No DELETE granted to the app role.
-- staff_change_log is append-only: only SELECT and INSERT.
-- oncall_contact.staff_member_id is additive and optional; a null value keeps the external-contact behaviour.
-- staff_members.document_*: encrypted document (AES-256-GCM with AAD coproperty|staff|document, security/field-crypto.ts),
-- blind index HMAC under STAFF_PII_INDEX_KEY over coproperty|type|number. The plaintext number is never stored; no last4 column.
CREATE TABLE "staff_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"team_code" text NOT NULL,
	"role_code" text NOT NULL,
	"supervisor_staff_id" uuid,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"status" text NOT NULL,
	CONSTRAINT "staff_assignment_status_check" CHECK ("staff_assignments"."status" in ('active', 'suspended', 'revoked')),
	CONSTRAINT "staff_assignment_dates_check" CHECK ("staff_assignments"."valid_to" is null or "staff_assignments"."valid_to" >= "staff_assignments"."valid_from")
);
--> statement-breakpoint
ALTER TABLE "staff_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "staff_assignments" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "staff_change_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"staff_id" uuid NOT NULL,
	"action" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_change_log_action_check" CHECK ("staff_change_log"."action" in ('create', 'assign', 'update_assignment', 'end_assignment'))
);
--> statement-breakpoint
ALTER TABLE "staff_change_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "staff_change_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "staff_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"employment" text DEFAULT 'direct' NOT NULL,
	"country_code" char(2) NOT NULL,
	"full_name" text NOT NULL,
	"user_id" text,
	"active" boolean DEFAULT true NOT NULL,
	"document_type" text,
	"document_ciphertext" text,
	"document_blind_index" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_member_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "staff_member_employment_check" CHECK ("staff_members"."employment" = 'direct'),
	CONSTRAINT "staff_member_document_type_check" CHECK ("staff_members"."document_type" is null or "staff_members"."document_type" in ('CC', 'CE', 'PA', 'NIT', 'PEP', 'PPT')),
	CONSTRAINT "staff_member_document_consistency_check" CHECK (("staff_members"."document_type" is null and "staff_members"."document_ciphertext" is null and "staff_members"."document_blind_index" is null)
        or ("staff_members"."document_type" is not null and "staff_members"."document_ciphertext" is not null and "staff_members"."document_blind_index" is not null)),
	CONSTRAINT "staff_member_name_check" CHECK (char_length(btrim("staff_members"."full_name")) between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "staff_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "staff_members" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "staff_role_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"role_code" text NOT NULL,
	"team_code" text NOT NULL,
	"name_es" text,
	CONSTRAINT "staff_role_catalog_role_unique" UNIQUE("coproperty_id","role_code"),
	CONSTRAINT "staff_role_catalog_role_team_unique" UNIQUE("coproperty_id","role_code","team_code")
);
--> statement-breakpoint
ALTER TABLE "staff_role_catalog" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "staff_role_catalog" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "staff_teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"team_code" text NOT NULL,
	"name_es" text,
	CONSTRAINT "staff_team_code_unique" UNIQUE("coproperty_id","team_code"),
	CONSTRAINT "staff_team_code_check" CHECK ("staff_teams"."team_code" in ('operativo', 'administrativo_conjunto'))
);
--> statement-breakpoint
ALTER TABLE "staff_teams" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "staff_teams" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "oncall_contact" ADD COLUMN "staff_member_id" uuid;--> statement-breakpoint
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignment_staff_fk" FOREIGN KEY ("coproperty_id","staff_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignment_supervisor_fk" FOREIGN KEY ("coproperty_id","supervisor_staff_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignment_role_fk" FOREIGN KEY ("coproperty_id","role_code","team_code") REFERENCES "public"."staff_role_catalog"("coproperty_id","role_code","team_code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_change_log" ADD CONSTRAINT "staff_change_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_coproperty_user_unique" UNIQUE("coproperty_id","user_id");--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_member_membership_fk" FOREIGN KEY ("coproperty_id","user_id") REFERENCES "public"."memberships"("coproperty_id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_catalog" ADD CONSTRAINT "staff_role_catalog_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_role_catalog" ADD CONSTRAINT "staff_role_catalog_team_fk" FOREIGN KEY ("coproperty_id","team_code") REFERENCES "public"."staff_teams"("coproperty_id","team_code") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_teams" ADD CONSTRAINT "staff_teams_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_assignment_open_role_uq" ON "staff_assignments" USING btree ("coproperty_id","staff_id","role_code") WHERE "staff_assignments"."valid_to" is null;--> statement-breakpoint
CREATE INDEX "staff_assignment_coproperty_staff_valid_idx" ON "staff_assignments" USING btree ("coproperty_id","staff_id","valid_from");--> statement-breakpoint
CREATE INDEX "staff_change_log_coproperty_staff_created_idx" ON "staff_change_log" USING btree ("coproperty_id","staff_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_member_user_uq" ON "staff_members" USING btree ("coproperty_id","user_id") WHERE "staff_members"."user_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "staff_member_document_uq" ON "staff_members" USING btree ("coproperty_id","document_blind_index") WHERE "staff_members"."document_blind_index" is not null;--> statement-breakpoint
ALTER TABLE "oncall_contact" ADD CONSTRAINT "oncall_contact_staff_member_fk" FOREIGN KEY ("coproperty_id","staff_member_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "staff_assignment_tenant_isolation" ON "staff_assignments" AS PERMISSIVE FOR ALL TO public USING ("staff_assignments"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("staff_assignments"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "staff_change_log_tenant_isolation" ON "staff_change_log" AS PERMISSIVE FOR ALL TO public USING ("staff_change_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("staff_change_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "staff_member_tenant_isolation" ON "staff_members" AS PERMISSIVE FOR ALL TO public USING ("staff_members"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("staff_members"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "staff_role_catalog_tenant_isolation" ON "staff_role_catalog" AS PERMISSIVE FOR ALL TO public USING ("staff_role_catalog"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("staff_role_catalog"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "staff_team_tenant_isolation" ON "staff_teams" AS PERMISSIVE FOR ALL TO public USING ("staff_teams"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("staff_teams"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
GRANT SELECT, INSERT ON "staff_teams", "staff_role_catalog", "staff_members" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("valid_to", "status") ON "staff_assignments" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "staff_change_log" TO gestiaph_app;
