CREATE TABLE "push_subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_subscription_user_endpoint_unique" UNIQUE("user_id","endpoint")
);
--> statement-breakpoint
ALTER TABLE "push_subscription" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "push_subscription_tenant_isolation" ON "push_subscription" AS PERMISSIVE FOR ALL TO public USING ("push_subscription"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("push_subscription"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "push_subscription" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON "push_subscription" TO gestiaph_app;
