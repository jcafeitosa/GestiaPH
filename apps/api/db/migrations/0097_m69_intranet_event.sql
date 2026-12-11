-- M69 intranet, slice 2 (eventos y agenda). Draft number 0097 passes the queue check on main today; the CTO queue lists 0126 (item 43) and the number is renamed at the merge turn.
CREATE TABLE "intranet_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"location" text,
	"audience" text DEFAULT 'all' NOT NULL,
	"status" text DEFAULT 'scheduled' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "intranet_event_title_check" CHECK (char_length(btrim("intranet_event"."title")) between 1 and 200),
	CONSTRAINT "intranet_event_description_check" CHECK (char_length("intranet_event"."description") <= 5000),
	CONSTRAINT "intranet_event_location_check" CHECK ("intranet_event"."location" is null or char_length(btrim("intranet_event"."location")) between 1 and 200),
	CONSTRAINT "intranet_event_audience_check" CHECK ("intranet_event"."audience" in ('all', 'owners')),
	CONSTRAINT "intranet_event_status_check" CHECK ("intranet_event"."status" in ('scheduled', 'cancelled')),
	CONSTRAINT "intranet_event_time_check" CHECK ("intranet_event"."ends_at" > "intranet_event"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "intranet_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "intranet_event_rsvp" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"response" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "intranet_event_rsvp_unique" UNIQUE("event_id","user_id"),
	CONSTRAINT "intranet_event_rsvp_response_check" CHECK ("intranet_event_rsvp"."response" in ('going', 'not_going'))
);
--> statement-breakpoint
ALTER TABLE "intranet_event_rsvp" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "intranet_event" ADD CONSTRAINT "intranet_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intranet_event_rsvp" ADD CONSTRAINT "intranet_event_rsvp_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intranet_event_rsvp" ADD CONSTRAINT "intranet_event_rsvp_event_id_intranet_event_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."intranet_event"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "intranet_event_agenda_idx" ON "intranet_event" USING btree ("coproperty_id","status","starts_at","id");--> statement-breakpoint
CREATE POLICY "intranet_event_tenant_isolation" ON "intranet_event" AS PERMISSIVE FOR ALL TO public USING ("intranet_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("intranet_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "intranet_event_rsvp_tenant_isolation" ON "intranet_event_rsvp" AS PERMISSIVE FOR ALL TO public USING ("intranet_event_rsvp"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("intranet_event_rsvp"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "intranet_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "intranet_event_rsvp" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Sin DELETE: los eventos se cancelan (status) y las respuestas se actualizan; la aplicación no borra.
GRANT SELECT, INSERT, UPDATE ON "intranet_event" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "intranet_event_rsvp" TO gestiaph_app;
