-- M39 time entries (migration 0106, queue slot after 0105 work_order_persistence).
-- RLS policy born TO gestiaph_app (rule C, decision #634): never TO public.
CREATE TABLE "time_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"staff_member_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"source" text NOT NULL,
	"device_id" uuid,
	"vendor_event_id" text,
	"correction_of" uuid,
	"country_code" char(2) NOT NULL,
	CONSTRAINT "time_entry_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "time_entry_kind_check" CHECK ("time_entries"."kind" in ('entry', 'exit')),
	CONSTRAINT "time_entry_source_check" CHECK ("time_entries"."source" in ('qr', 'app'))
);
--> statement-breakpoint
ALTER TABLE "time_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "time_entries" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entries_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entry_staff_fk" FOREIGN KEY ("coproperty_id","staff_member_id") REFERENCES "public"."staff_members"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_entries" ADD CONSTRAINT "time_entry_correction_fk" FOREIGN KEY ("coproperty_id","correction_of") REFERENCES "public"."time_entries"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "time_entry_staff_occurred_idx" ON "time_entries" USING btree ("coproperty_id","staff_member_id","occurred_at");--> statement-breakpoint
CREATE POLICY "time_entry_tenant_isolation" ON "time_entries" AS PERMISSIVE FOR ALL TO gestiaph_app USING ("time_entries"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("time_entries"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
GRANT SELECT, INSERT ON "time_entries" TO gestiaph_app;
