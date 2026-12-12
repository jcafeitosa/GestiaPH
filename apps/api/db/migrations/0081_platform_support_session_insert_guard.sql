-- G-PLATFORM-ADMIN hardening: a support session unlocks the support reads of ~22 tenant tables
-- (platform_support_session_active, 0025), so who may write one is decided in the database too.
-- Before: any role with app.user_id = operator_user_id could insert a row for any coproperty.
-- After: the writer must hold platform_operator or platform_support, and the row must name the
-- coproperty the transaction is scoped to (the handler switches scope to the looked-up coproperty first).
DROP POLICY "platform_support_session_operator_insert" ON "platform_support_session";--> statement-breakpoint
CREATE POLICY "platform_support_session_operator_insert" ON "platform_support_session" AS PERMISSIVE FOR INSERT TO public WITH CHECK (
  "platform_support_session"."operator_user_id" = current_setting('app.user_id', true)
  and "platform_support_session"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
  and exists (
    select 1 from "platform_role_grant" as g
    where g.user_id = current_setting('app.user_id', true)
      and g.role in ('platform_operator', 'platform_support')
  )
);
