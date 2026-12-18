CREATE TABLE "security_alert" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"raised_by_user_id" text NOT NULL,
	"message" text,
	"location" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "security_alert" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "security_alert" ADD CONSTRAINT "security_alert_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_alert" ADD CONSTRAINT "security_alert_raised_by_user_id_user_id_fk" FOREIGN KEY ("raised_by_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "security_alert_coproperty_created_idx" ON "security_alert" USING btree ("coproperty_id","created_at");--> statement-breakpoint
CREATE POLICY "security_alert_tenant_isolation" ON "security_alert" AS PERMISSIVE FOR ALL TO public USING ("security_alert"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("security_alert"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "security_alert" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "security_alert" TO gestiaph_app;
