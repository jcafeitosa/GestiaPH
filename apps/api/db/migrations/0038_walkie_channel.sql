CREATE TABLE "oncall_contact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"schedule" text NOT NULL,
	"escalation_order" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_contact_order_unique" UNIQUE("coproperty_id","escalation_order"),
	CONSTRAINT "oncall_contact_name_check" CHECK (char_length(btrim("oncall_contact"."full_name")) between 1 and 200),
	CONSTRAINT "oncall_contact_phone_check" CHECK (char_length(btrim("oncall_contact"."phone")) between 1 and 40),
	CONSTRAINT "oncall_contact_schedule_check" CHECK (char_length(btrim("oncall_contact"."schedule")) between 1 and 200),
	CONSTRAINT "oncall_contact_order_check" CHECK ("oncall_contact"."escalation_order" between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "oncall_contact" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "oncall_contact_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"contact_id" uuid NOT NULL,
	"action" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_contact_audit_action_check" CHECK ("oncall_contact_audit"."action" in ('create', 'update', 'delete'))
);
--> statement-breakpoint
ALTER TABLE "oncall_contact_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "walkie_channel" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "walkie_channel_slug_unique" UNIQUE("coproperty_id","slug")
);
--> statement-breakpoint
ALTER TABLE "walkie_channel" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task" ADD COLUMN "assignee_user_id" text;--> statement-breakpoint
ALTER TABLE "oncall_contact" ADD CONSTRAINT "oncall_contact_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oncall_contact_audit" ADD CONSTRAINT "oncall_contact_audit_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkie_channel" ADD CONSTRAINT "walkie_channel_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oncall_contact_audit_coproperty_occurred_idx" ON "oncall_contact_audit" USING btree ("coproperty_id","occurred_at");--> statement-breakpoint
CREATE POLICY "oncall_contact_tenant_isolation" ON "oncall_contact" AS PERMISSIVE FOR ALL TO public USING ("oncall_contact"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("oncall_contact"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "oncall_contact_audit_tenant_isolation" ON "oncall_contact_audit" AS PERMISSIVE FOR ALL TO public USING ("oncall_contact_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("oncall_contact_audit"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "walkie_channel_tenant_isolation" ON "walkie_channel" AS PERMISSIVE FOR ALL TO public USING ("walkie_channel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("walkie_channel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "walkie_channel" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "walkie_channel" TO gestiaph_app;
