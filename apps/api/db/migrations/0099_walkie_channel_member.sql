CREATE TABLE "walkie_channel_member" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"channel_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"added_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "walkie_channel_member_unique" UNIQUE("channel_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "walkie_channel_member" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "walkie_channel_member" ADD CONSTRAINT "walkie_channel_member_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "walkie_channel_member" ADD CONSTRAINT "walkie_channel_member_channel_id_walkie_channel_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."walkie_channel"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "walkie_channel_member_tenant_isolation" ON "walkie_channel_member" AS PERMISSIVE FOR ALL TO public USING ("walkie_channel_member"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("walkie_channel_member"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "walkie_channel_member" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "walkie_channel_member" TO gestiaph_app;
