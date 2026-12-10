CREATE TABLE "announcement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"layer" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"audience" jsonb NOT NULL,
	"crisis_category" text,
	"justification" text,
	"created_by" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_fingerprint" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcement_idempotency_unique" UNIQUE("coproperty_id","idempotency_key"),
	CONSTRAINT "announcement_layer_check" CHECK ("announcement"."layer" in ('informativo', 'urgente', 'crisis', 'asamblea', 'patrocinio')),
	CONSTRAINT "announcement_title_check" CHECK (char_length("announcement"."title") between 1 and 160),
	CONSTRAINT "announcement_body_check" CHECK (char_length("announcement"."body") between 1 and 4000),
	CONSTRAINT "announcement_audience_check" CHECK (jsonb_typeof("announcement"."audience") = 'object'),
	CONSTRAINT "announcement_crisis_check" CHECK (("announcement"."layer" = 'crisis') = ("announcement"."crisis_category" is not null) and ("announcement"."crisis_category" is null or "announcement"."crisis_category" = 'physical_safety')),
	CONSTRAINT "announcement_justification_check" CHECK ("announcement"."layer" <> 'crisis' or char_length("announcement"."justification") between 1 and 500)
);
--> statement-breakpoint
ALTER TABLE "announcement" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "processed_event" (
	"consumer" text NOT NULL,
	"event_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "processed_event_pk" PRIMARY KEY("consumer","event_id")
);
--> statement-breakpoint
ALTER TABLE "processed_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "announcement_coproperty_published_idx" ON "announcement" USING btree ("coproperty_id","published_at");--> statement-breakpoint
CREATE POLICY "announcement_tenant_isolation" ON "announcement" AS PERMISSIVE FOR ALL TO public USING ("announcement"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("announcement"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "processed_event_tenant_isolation" ON "processed_event" AS PERMISSIVE FOR ALL TO public USING ("processed_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("processed_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "announcement" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "processed_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "announcement", "processed_event" TO gestiaph_app;
