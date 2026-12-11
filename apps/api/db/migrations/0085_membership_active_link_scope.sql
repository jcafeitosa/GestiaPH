-- P0 (CISO, after #241): a session of coproperty X could write a membership that names management company M2 and so take
-- M2's scope (the scope comes from memberships.management_company_id, see tenant/guard.ts). The memberships policy checked only
-- coproperty_id in WITH CHECK, and gestiaph_app held INSERT and UPDATE on memberships. This migration closes that hole:
--   1. memberships: a RESTRICTIVE policy for gestiaph_app requires an ACTIVE coproperty_management link for the exact
--      (coproperty_id, management_company_id) of the row, on INSERT and on UPDATE (WITH CHECK). The EXISTS runs as the
--      invoker: coproperty_management_tenant_read shows the rows of app.coproperty_id, which the tenant policy already pins.
--      The owner connection (fixtures, seed, platform operator) is not targeted by the policy.
--   2. memberships: column-level UPDATE for gestiaph_app. Only roles stays updatable. coproperty_id, management_company_id and
--      user_id are not, so a membership cannot move to another coproperty, another management company or another user.
--      No application code updates memberships today (invitation acceptance inserts through the tenant context).
--   3. coproperties and management_companies: gestiaph_app loses INSERT and DELETE (only the owner creates roots). UPDATE is
--      column-level: coproperties.display_name and management_companies.legal_name only. management_company_id and
--      country_code stay with the owner (the first is the scope of the root, the second drives the jurisdiction rules).

CREATE POLICY "memberships_active_link_insert" ON "memberships" AS RESTRICTIVE FOR INSERT TO "gestiaph_app" WITH CHECK (exists (select 1 from "coproperty_management" as cm where cm.coproperty_id = "memberships"."coproperty_id" and cm.management_company_id = "memberships"."management_company_id" and cm.status = 'ACTIVE' and cm.ended_at is null));--> statement-breakpoint
CREATE POLICY "memberships_active_link_update" ON "memberships" AS RESTRICTIVE FOR UPDATE TO "gestiaph_app" USING ("memberships"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK (exists (select 1 from "coproperty_management" as cm where cm.coproperty_id = "memberships"."coproperty_id" and cm.management_company_id = "memberships"."management_company_id" and cm.status = 'ACTIVE' and cm.ended_at is null));--> statement-breakpoint
REVOKE UPDATE ON "memberships" FROM "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("roles") ON "memberships" TO "gestiaph_app";--> statement-breakpoint
REVOKE INSERT, DELETE ON "coproperties", "management_companies" FROM "gestiaph_app";--> statement-breakpoint
REVOKE UPDATE ON "coproperties", "management_companies" FROM "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("display_name") ON "coproperties" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("legal_name") ON "management_companies" TO "gestiaph_app";
