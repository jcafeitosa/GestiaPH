-- Keep portfolio reads available through coproperty_management_tenant_read, while requiring writes
-- to match both the active management company and the active coproperty.
DROP POLICY "coproperty_management_company_write" ON "coproperty_management";--> statement-breakpoint
CREATE POLICY "coproperty_management_company_insert" ON "coproperty_management" AS PERMISSIVE FOR INSERT TO public WITH CHECK (
  "coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid
  and "coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
);--> statement-breakpoint
CREATE POLICY "coproperty_management_company_update" ON "coproperty_management" AS PERMISSIVE FOR UPDATE TO public
  USING (
    "coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid
    and "coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
  )
  WITH CHECK (
    "coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid
    and "coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
  );--> statement-breakpoint
CREATE POLICY "coproperty_management_company_delete" ON "coproperty_management" AS PERMISSIVE FOR DELETE TO public USING (
  "coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid
  and "coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
);
