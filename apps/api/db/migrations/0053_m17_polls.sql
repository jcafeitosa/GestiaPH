CREATE TABLE "poll" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"title" text NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"disclaimer_key" text NOT NULL,
	"one_vote_per_unit" boolean DEFAULT true NOT NULL,
	"allow_change" boolean DEFAULT false NOT NULL,
	"anonymous" boolean DEFAULT false NOT NULL,
	"max_choices" integer DEFAULT 1 NOT NULL,
	"allow_residents" boolean DEFAULT false NOT NULL,
	"live_results" boolean DEFAULT false NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	CONSTRAINT "poll_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "poll_kind_check" CHECK ("poll"."kind" in ('sondeo', 'votacion_simple', 'votacion_multiple', 'likert')),
	CONSTRAINT "poll_status_check" CHECK ("poll"."status" in ('draft', 'published', 'closed')),
	CONSTRAINT "poll_window_check" CHECK ("poll"."closes_at" > "poll"."opens_at"),
	CONSTRAINT "poll_max_choices_check" CHECK ("poll"."max_choices" >= 1)
);
--> statement-breakpoint
ALTER TABLE "poll" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "poll_ballot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"poll_id" uuid NOT NULL,
	"receipt_id" uuid,
	"option_ids" uuid[] NOT NULL
);
--> statement-breakpoint
ALTER TABLE "poll_ballot" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "poll_option" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"poll_id" uuid NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "poll_option_position_unique" UNIQUE("poll_id","position")
);
--> statement-breakpoint
ALTER TABLE "poll_option" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "poll_vote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"poll_id" uuid NOT NULL,
	"unit_id" uuid NOT NULL,
	"voter_person_id" uuid,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "poll_vote_unit_unique" UNIQUE("poll_id","unit_id")
);
--> statement-breakpoint
ALTER TABLE "poll_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "poll_ballot" ADD CONSTRAINT "poll_ballot_poll_fk" FOREIGN KEY ("coproperty_id","poll_id") REFERENCES "public"."poll"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_option" ADD CONSTRAINT "poll_option_poll_fk" FOREIGN KEY ("coproperty_id","poll_id") REFERENCES "public"."poll"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "poll_vote" ADD CONSTRAINT "poll_vote_poll_fk" FOREIGN KEY ("coproperty_id","poll_id") REFERENCES "public"."poll"("coproperty_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "poll_ballot_poll_idx" ON "poll_ballot" USING btree ("poll_id");--> statement-breakpoint
CREATE INDEX "poll_option_poll_idx" ON "poll_option" USING btree ("poll_id");--> statement-breakpoint
CREATE POLICY "poll_tenant_isolation" ON "poll" AS PERMISSIVE FOR ALL TO public USING ("poll"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("poll"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "poll_ballot_tenant_isolation" ON "poll_ballot" AS PERMISSIVE FOR ALL TO public USING ("poll_ballot"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("poll_ballot"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "poll_option_tenant_isolation" ON "poll_option" AS PERMISSIVE FOR ALL TO public USING ("poll_option"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("poll_option"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "poll_vote_tenant_isolation" ON "poll_vote" AS PERMISSIVE FOR ALL TO public USING ("poll_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("poll_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "poll" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "poll_ballot" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "poll_option" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "poll_vote" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "poll", "poll_ballot", "poll_option", "poll_vote" TO gestiaph_app;
