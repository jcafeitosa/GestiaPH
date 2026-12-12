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
ALTER TABLE "walkie_channel" ADD CONSTRAINT "walkie_channel_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "walkie_channel_tenant_isolation" ON "walkie_channel" AS PERMISSIVE FOR ALL TO public USING ("walkie_channel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("walkie_channel"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "walkie_channel" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "walkie_channel" TO gestiaph_app;
