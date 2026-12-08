ALTER TABLE "coproperties" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "management_companies" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "memberships" ALTER COLUMN "user_id" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_coproperty_id_pk" PRIMARY KEY("user_id","coproperty_id");--> statement-breakpoint
ALTER TABLE "coproperties" ADD CONSTRAINT "coproperties_management_company_id_management_companies_id_fk" FOREIGN KEY ("management_company_id") REFERENCES "public"."management_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_management_company_id_management_companies_id_fk" FOREIGN KEY ("management_company_id") REFERENCES "public"."management_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "coproperties_tenant_isolation" ON "coproperties" AS PERMISSIVE FOR ALL TO public USING ("coproperties"."id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("coproperties"."id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "management_companies_tenant_isolation" ON "management_companies" AS PERMISSIVE FOR ALL TO public USING ("management_companies"."id" = current_setting('app.management_company_id', true)::uuid) WITH CHECK ("management_companies"."id" = current_setting('app.management_company_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "memberships_self_select" ON "memberships" AS PERMISSIVE FOR SELECT TO public USING ("memberships"."user_id" = current_setting('app.user_id', true));--> statement-breakpoint
CREATE POLICY "memberships_tenant_isolation" ON "memberships" AS PERMISSIVE FOR ALL TO public USING ("memberships"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid) WITH CHECK ("memberships"."coproperty_id" = current_setting('app.coproperty_id', true)::uuid);--> statement-breakpoint
-- Runtime role used by tenant transactions (SET LOCAL ROLE). Not a superuser, not owner: RLS applies.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gestiaph_app') THEN
    CREATE ROLE gestiaph_app NOLOGIN;
  END IF;
END $$;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON "management_companies", "coproperties", "memberships" TO gestiaph_app;--> statement-breakpoint
