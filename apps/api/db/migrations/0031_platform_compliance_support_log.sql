-- G-PLATFORM-ADMIN (PLAT-15): platform_compliance reviews the support-session log.
-- The log holds no tenant rows; compliance reads every row by a permissive SELECT policy keyed on its grant.
-- Writes stay with the start-session path (INSERT policy from 0022). No UPDATE or DELETE is possible (append-only trigger).
CREATE POLICY "platform_support_session_compliance_select" ON "platform_support_session" AS PERMISSIVE FOR SELECT TO public USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_compliance'));
