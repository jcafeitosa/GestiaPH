-- G-PLATFORM-ADMIN (PLAT-15): platform_finance reads coproperty metadata only (ids and country), for counts.
-- Not tenant data: no policy on any table with coproperty_id, so finance does not read L1/L2 rows.
CREATE POLICY "coproperties_platform_finance_read" ON "coproperties" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_finance'));
