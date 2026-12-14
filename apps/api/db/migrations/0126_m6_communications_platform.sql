-- M6 communications platform (#559/#561/#563, spec M6 §5, ADR-020).
-- notification_request: notification intent, one per (coproperty_id, dedupe_key).
-- delivery_attempt: per-recipient/channel try; UNIQUE (channel, provider_ref) is the send idempotency key.
-- contact_preference: one current row per (person_id, channel, category).
-- Rule C (#634): every policy is TO gestiaph_app, never public. The snapshot 0126 was regenerated from
-- schema.ts; the parcel/visitor statements drizzle-kit also emitted are already applied by 0123/0124 and
-- are not repeated here.
CREATE TABLE "contact_preference" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"person_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"channel" text NOT NULL,
	"category" text NOT NULL,
	"opt_in_at" timestamp with time zone,
	"opt_out_at" timestamp with time zone,
	"source" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_preference_person_channel_category_unique" UNIQUE("person_id","channel","category"),
	CONSTRAINT "contact_preference_channel_check" CHECK ("contact_preference"."channel" in ('in-app', 'push', 'email', 'whatsapp', 'sms')),
	CONSTRAINT "contact_preference_category_check" CHECK ("contact_preference"."category" in ('operativa', 'comercial')),
	CONSTRAINT "contact_preference_window_check" CHECK (not ("contact_preference"."opt_in_at" is not null and "contact_preference"."opt_out_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "contact_preference" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "delivery_attempt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"request_id" uuid NOT NULL,
	"recipient_id" text NOT NULL,
	"channel" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"next_at" timestamp with time zone,
	"provider_ref" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "delivery_attempt_provider_unique" UNIQUE("channel","provider_ref"),
	CONSTRAINT "delivery_attempt_channel_check" CHECK ("delivery_attempt"."channel" in ('in-app', 'push', 'email', 'whatsapp', 'sms')),
	CONSTRAINT "delivery_attempt_status_check" CHECK ("delivery_attempt"."status" in ('queued', 'sent', 'delivered', 'read', 'failed', 'dead')),
	CONSTRAINT "delivery_attempt_attempts_check" CHECK ("delivery_attempt"."attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "delivery_attempt" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notification_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"category" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"source_event_id" uuid NOT NULL,
	"template_id" text,
	"announcement_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_request_dedupe_unique" UNIQUE("coproperty_id","dedupe_key"),
	CONSTRAINT "notification_request_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "notification_request_category_check" CHECK ("notification_request"."category" in ('operativa', 'comercial'))
);
--> statement-breakpoint
ALTER TABLE "notification_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "contact_preference" ADD CONSTRAINT "contact_preference_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_preference" ADD CONSTRAINT "contact_preference_person_fk" FOREIGN KEY ("person_id","coproperty_id") REFERENCES "public"."person"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_attempt" ADD CONSTRAINT "delivery_attempt_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "delivery_attempt" ADD CONSTRAINT "delivery_attempt_request_fk" FOREIGN KEY ("request_id","coproperty_id") REFERENCES "public"."notification_request"("id","coproperty_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_request" ADD CONSTRAINT "notification_request_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contact_preference_coproperty_idx" ON "contact_preference" USING btree ("coproperty_id","channel");--> statement-breakpoint
CREATE INDEX "delivery_attempt_request_idx" ON "delivery_attempt" USING btree ("coproperty_id","request_id");--> statement-breakpoint
CREATE INDEX "delivery_attempt_channel_status_idx" ON "delivery_attempt" USING btree ("coproperty_id","channel","status");--> statement-breakpoint
CREATE INDEX "notification_request_announcement_idx" ON "notification_request" USING btree ("coproperty_id","announcement_id");--> statement-breakpoint
CREATE POLICY "contact_preference_tenant_isolation" ON "contact_preference" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("contact_preference"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("contact_preference"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "delivery_attempt_tenant_isolation" ON "delivery_attempt" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("delivery_attempt"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("delivery_attempt"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "notification_request_tenant_isolation" ON "notification_request" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("notification_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("notification_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "contact_preference" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "delivery_attempt" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notification_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "contact_preference" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "delivery_attempt" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "notification_request" TO gestiaph_app;
