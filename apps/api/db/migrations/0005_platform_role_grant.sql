CREATE TABLE "platform_role_grant" (
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_role_grant_user_id_role_pk" PRIMARY KEY("user_id","role"),
	CONSTRAINT "platform_role_grant_role_check" CHECK ("platform_role_grant"."role" in ('platform_operator'))
);
--> statement-breakpoint
ALTER TABLE "platform_role_grant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_role_grant" ADD CONSTRAINT "platform_role_grant_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "coproperties_platform_operator_read" ON "coproperties" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
CREATE POLICY "platform_role_grant_self_select" ON "platform_role_grant" AS PERMISSIVE FOR SELECT TO public USING ("platform_role_grant"."user_id" = current_setting('app.user_id', true));--> statement-breakpoint
GRANT SELECT ON "platform_role_grant" TO gestiaph_app;
