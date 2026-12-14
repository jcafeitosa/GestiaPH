-- M7 reservas (0130): blackout storage and the on-behalf motivo (issues #568 and #569; spec M7 sections 5 and 6).
-- reservation_blackout is a tenant table: ENABLE + FORCE RLS on coproperty_id and one policy TO gestiaph_app (rule C,
-- decision #634). The app creates, lists and removes admin blackouts; source 'work_order' stays reserved for the M11
-- feed (seam addWorkOrderBlackouts, not wired in production yet). reservation.motivo keeps the RN-6 motivo (es-CO) that
-- the API already validates, so the holder and the admin screen can read it back; reservation.booking.created.v1
-- carries only a hasMotivo flag, never the text (CTO decision, the #313 PII concern).
--
-- The snapshot of this migration is the drizzle-kit snapshot of the whole schema.ts (queue rule 3); this SQL file keeps
-- only the statements of this turn, because earlier hand-written migrations (0123/0124) are already applied.
CREATE TABLE "reservation_blackout" (
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"area_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"reason" text,
	"source" text DEFAULT 'admin' NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reservation_blackout_coproperty_id_id_pk" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "reservation_blackout_range_check" CHECK ("reservation_blackout"."starts_at" < "reservation_blackout"."ends_at"),
	CONSTRAINT "reservation_blackout_country_check" CHECK ("reservation_blackout"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "reservation_blackout_reason_check" CHECK ("reservation_blackout"."reason" is null or char_length("reservation_blackout"."reason") between 1 and 500),
	CONSTRAINT "reservation_blackout_source_check" CHECK ("reservation_blackout"."source" in ('admin', 'work_order'))
);
--> statement-breakpoint
ALTER TABLE "reservation_blackout" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservation_blackout" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservation" ADD COLUMN "motivo" text;--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_area_fk" FOREIGN KEY ("coproperty_id","area_id") REFERENCES "public"."common_area"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservation_blackout_area_idx" ON "reservation_blackout" USING btree ("coproperty_id","area_id","starts_at");--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_motivo_check" CHECK ("reservation"."motivo" is null or char_length("reservation"."motivo") between 1 and 500);--> statement-breakpoint
CREATE POLICY "reservation_blackout_tenant_isolation" ON "reservation_blackout" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("reservation_blackout"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("reservation_blackout"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Least privilege: the admin routes create, list and remove blackouts; no UPDATE.
GRANT SELECT, INSERT, DELETE ON "reservation_blackout" TO "gestiaph_app";