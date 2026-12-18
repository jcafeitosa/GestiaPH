CREATE TABLE "move_policy" (
	"coproperty_id" uuid PRIMARY KEY NOT NULL,
	"country_code" char(2) NOT NULL,
	"max_moves_per_day" integer,
	"allowed_start_minute" integer,
	"allowed_end_minute" integer,
	"blackout_dates" date[],
	"lead_time_days" integer,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "move_policy_max_moves_check" CHECK ("move_policy"."max_moves_per_day" is null or "move_policy"."max_moves_per_day" > 0),
	CONSTRAINT "move_policy_lead_time_check" CHECK ("move_policy"."lead_time_days" is null or "move_policy"."lead_time_days" >= 0),
	CONSTRAINT "move_policy_hours_check" CHECK (("move_policy"."allowed_start_minute" is null and "move_policy"."allowed_end_minute" is null) or ("move_policy"."allowed_start_minute" is not null and "move_policy"."allowed_end_minute" is not null and "move_policy"."allowed_start_minute" >= 0 and "move_policy"."allowed_end_minute" <= 1440 and "move_policy"."allowed_start_minute" < "move_policy"."allowed_end_minute"))
);
--> statement-breakpoint
ALTER TABLE "move_policy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "move_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"unit_id" uuid NOT NULL,
	"direction" text NOT NULL,
	"status" text DEFAULT 'requested' NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"company_name" text NOT NULL,
	"vehicle_plate_hash" text,
	"requested_by" text NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"decision_reason" text,
	"token_hash" text,
	"client_event_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "move_request_client_event_unique" UNIQUE("coproperty_id","client_event_id"),
	CONSTRAINT "move_request_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "move_request_direction_check" CHECK ("move_request"."direction" in ('in', 'out')),
	CONSTRAINT "move_request_status_check" CHECK ("move_request"."status" in ('requested', 'approved', 'rejected', 'scheduled', 'in_progress', 'completed', 'cancelled')),
	CONSTRAINT "move_request_window_check" CHECK ("move_request"."window_end" > "move_request"."window_start")
);
--> statement-breakpoint
ALTER TABLE "move_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "move_policy" ADD CONSTRAINT "move_policy_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_request" ADD CONSTRAINT "move_request_unit_fk" FOREIGN KEY ("unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "move_request_window_idx" ON "move_request" USING btree ("coproperty_id","window_start");--> statement-breakpoint
CREATE POLICY "move_policy_tenant_isolation" ON "move_policy" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("move_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("move_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "move_request_tenant_isolation" ON "move_request" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("move_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("move_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- M18 mudanzas: FORCE RLS and runtime grants (no DELETE: a move request is cancelled by status, never removed).
ALTER TABLE "move_policy" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "move_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "move_policy", "move_request" TO gestiaph_app;
