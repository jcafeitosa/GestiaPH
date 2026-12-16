--> statement-breakpoint
CREATE TABLE "domain_event" (
	"event_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
	"type" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"actor" jsonb NOT NULL,
	"correlation_id" text NOT NULL,
	"causation_id" text,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "domain_event" ADD CONSTRAINT "domain_event_coproperty_fk" FOREIGN KEY ("coproperty_id") REFERENCES "coproperties"("id") ON DELETE restrict;
--> statement-breakpoint
CREATE INDEX "domain_event_published_null_idx" ON "domain_event" USING btree (("published_at")) WHERE "published_at" IS NULL;
--> statement-breakpoint
CREATE INDEX "domain_event_coproperty_type_idx" ON "domain_event" USING btree ("coproperty_id","type");
--> statement-breakpoint
ALTER TABLE "domain_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "domain_event_tenant_isolation" ON "domain_event" AS PERMISSIVE FOR ALL TO public USING ("domain_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("domain_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "domain_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "domain_event" TO gestiaph_app;
