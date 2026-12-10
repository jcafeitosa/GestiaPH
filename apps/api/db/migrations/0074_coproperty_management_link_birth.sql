DROP POLICY "coproperty_management_company_write" ON "coproperty_management" CASCADE;--> statement-breakpoint
CREATE POLICY "coproperty_management_coproperty_insert" ON "coproperty_management" AS PERMISSIVE FOR INSERT TO public WITH CHECK ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_company_update" ON "coproperty_management" AS PERMISSIVE FOR UPDATE TO public USING ("coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid) WITH CHECK ("coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_coproperty_update" ON "coproperty_management" AS PERMISSIVE FOR UPDATE TO public USING ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Root tenant tables: FORCE, as every coproperty_id table since 0020. Under FORCE the table owner is subject to the policies
-- too (an unscoped owner statement sees and writes no rows). The owner's scoped writes are in the seeds and test fixtures.
ALTER TABLE "coproperties" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "management_companies" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- A link is terminated, never deleted, and its identity columns never change. The app role gets UPDATE on status and
-- ended_at only, and no DELETE (0003 granted all four). The INSERT grant from 0003 stays; the policy above decides it.
REVOKE UPDATE, DELETE ON "coproperty_management" FROM gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "ended_at") ON "coproperty_management" TO gestiaph_app;
