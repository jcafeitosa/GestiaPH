-- M39 attendance (#551 turno/puesto/politica/excepcion, #552/#553 overtime pre-approval).
-- Tenant tables: coproperty_id on every row, RLS ENABLE + FORCE, rule C policy TO gestiaph_app (never public),
-- composite tenant FKs to staff_members/time_entries, and the minimum grants the app uses (SELECT, INSERT, UPDATE:
-- policies are upserted, shifts change status and decisions update the row; no DELETE).
-- Source: docs/specs/modulos/M39-asistencia.md (sections 5 and 6) and apps/api/src/modules/attendance/domain.ts.

CREATE TABLE "attendance_policies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"rule_pack_id" text NOT NULL,
	"geo_enabled" boolean DEFAULT false NOT NULL,
	"biometric_enabled" boolean DEFAULT false NOT NULL,
	"early_tolerance_minutes" integer DEFAULT 0 NOT NULL,
	"late_tolerance_minutes" integer DEFAULT 0 NOT NULL,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_policy_coproperty_unique" UNIQUE("coproperty_id"),
	CONSTRAINT "attendance_policy_rule_pack_check" CHECK (char_length(btrim("attendance_policies"."rule_pack_id")) between 1 and 80),
	CONSTRAINT "attendance_policy_tolerance_check" CHECK ("attendance_policies"."early_tolerance_minutes" between 0 and 240 and "attendance_policies"."late_tolerance_minutes" between 0 and 240)
);--> statement-breakpoint
ALTER TABLE "attendance_policies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendance_policies" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_post_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "attendance_post_code_unique" UNIQUE("coproperty_id","code"),
	CONSTRAINT "attendance_post_code_check" CHECK ("attendance_posts"."code" ~ '^[A-Za-z0-9_-]{1,40}$'),
	CONSTRAINT "attendance_post_name_check" CHECK (char_length(btrim("attendance_posts"."name")) between 1 and 120)
);--> statement-breakpoint
ALTER TABLE "attendance_posts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendance_posts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"post_id" uuid,
	"staff_member_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_shift_status_check" CHECK ("attendance_shifts"."status" in ('draft', 'published', 'cancelled')),
	CONSTRAINT "attendance_shift_window_check" CHECK ("attendance_shifts"."ends_at" > "attendance_shifts"."starts_at" and "attendance_shifts"."ends_at" - "attendance_shifts"."starts_at" <= interval '24 hours')
);--> statement-breakpoint
ALTER TABLE "attendance_shifts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendance_shifts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_exceptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"time_entry_id" uuid,
	"type" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"requested_by" text NOT NULL,
	"approved_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_exception_type_check" CHECK ("attendance_exceptions"."type" in ('missing_punch', 'late', 'unclosed_exit', 'absence', 'overtime')),
	CONSTRAINT "attendance_exception_status_check" CHECK ("attendance_exceptions"."status" in ('requested', 'approved', 'rejected')),
	CONSTRAINT "attendance_exception_decision_check" CHECK (("attendance_exceptions"."status" = 'requested' and "attendance_exceptions"."approved_by" is null)
        or ("attendance_exceptions"."status" in ('approved', 'rejected') and "attendance_exceptions"."approved_by" is not null and "attendance_exceptions"."approved_by" <> "attendance_exceptions"."requested_by"))
);--> statement-breakpoint
ALTER TABLE "attendance_exceptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendance_exceptions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "overtime_pre_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"requested_by_roles" jsonb NOT NULL,
	"approved_by" text,
	"date" date NOT NULL,
	"minutes_requested" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "overtime_pre_approval_minutes_check" CHECK ("overtime_pre_approvals"."minutes_requested" between 1 and 1440),
	CONSTRAINT "overtime_pre_approval_status_check" CHECK ("overtime_pre_approvals"."status" in ('pending', 'approved', 'rejected', 'cancelled')),
	CONSTRAINT "overtime_pre_approval_decision_check" CHECK (("overtime_pre_approvals"."status" in ('pending', 'cancelled') and "overtime_pre_approvals"."approved_by" is null)
        or ("overtime_pre_approvals"."status" in ('approved', 'rejected') and "overtime_pre_approvals"."approved_by" is not null and "overtime_pre_approvals"."approved_by" <> "overtime_pre_approvals"."requested_by"))
);--> statement-breakpoint
ALTER TABLE "overtime_pre_approvals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "overtime_pre_approvals" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "attendance_policies" ADD CONSTRAINT "attendance_policies_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_posts" ADD CONSTRAINT "attendance_posts_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_shifts" ADD CONSTRAINT "attendance_shifts_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_shifts" ADD CONSTRAINT "attendance_shift_post_fk" FOREIGN KEY ("coproperty_id","post_id") REFERENCES "public"."attendance_posts"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_shifts" ADD CONSTRAINT "attendance_shift_staff_fk" FOREIGN KEY ("coproperty_id","staff_member_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_exceptions" ADD CONSTRAINT "attendance_exceptions_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_exceptions" ADD CONSTRAINT "attendance_exception_staff_fk" FOREIGN KEY ("coproperty_id","staff_member_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_exceptions" ADD CONSTRAINT "attendance_exception_time_entry_fk" FOREIGN KEY ("coproperty_id","time_entry_id") REFERENCES "public"."time_entries"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overtime_pre_approvals" ADD CONSTRAINT "overtime_pre_approvals_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "overtime_pre_approvals" ADD CONSTRAINT "overtime_pre_approval_staff_fk" FOREIGN KEY ("coproperty_id","staff_member_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attendance_exception_staff_idx" ON "attendance_exceptions" USING btree ("coproperty_id","staff_member_id");--> statement-breakpoint
CREATE INDEX "attendance_shift_staff_starts_idx" ON "attendance_shifts" USING btree ("coproperty_id","staff_member_id","starts_at");--> statement-breakpoint
CREATE INDEX "overtime_pre_approval_staff_date_idx" ON "overtime_pre_approvals" USING btree ("coproperty_id","staff_member_id","date");--> statement-breakpoint
CREATE POLICY "attendance_policy_tenant_isolation" ON "attendance_policies" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("attendance_policies"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("attendance_policies"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attendance_post_tenant_isolation" ON "attendance_posts" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("attendance_posts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("attendance_posts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attendance_shift_tenant_isolation" ON "attendance_shifts" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("attendance_shifts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("attendance_shifts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "attendance_exception_tenant_isolation" ON "attendance_exceptions" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("attendance_exceptions"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("attendance_exceptions"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "overtime_pre_approval_tenant_isolation" ON "overtime_pre_approvals" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("overtime_pre_approvals"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("overtime_pre_approvals"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "attendance_policies" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "attendance_posts" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "attendance_shifts" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "attendance_exceptions" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "overtime_pre_approvals" TO gestiaph_app;
