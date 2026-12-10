-- G-PLATFORM-ADMIN (PLAT-16): read access for an active platform support session, on top of G-TENANT (0020).
-- Permissive SELECT policies: a row is visible only when the current platform user holds an unexpired support
-- session on that row's coproperty (platform_support_session_active). Write policies are unchanged.
-- Tables: every table with coproperty_id in 0020, plus coproperties (by id).
CREATE POLICY "access_audit_log_support_session_read" ON "access_audit_log" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("access_audit_log"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "approval_support_session_read" ON "approval" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("approval"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "approval_vote_support_session_read" ON "approval_vote" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("approval_vote"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "coefficient_value_support_session_read" ON "coefficient_value" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("coefficient_value"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "coefficient_version_support_session_read" ON "coefficient_version" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("coefficient_version"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "common_area_support_session_read" ON "common_area" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("common_area"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "coproperty_management_support_session_read" ON "coproperty_management" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("coproperty_management"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "event_store_support_session_read" ON "event_store" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("event_store"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "membership_invitation_support_session_read" ON "membership_invitation" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("membership_invitation"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "memberships_support_session_read" ON "memberships" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("memberships"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "obligation_support_session_read" ON "obligation" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("obligation"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "parcel_support_session_read" ON "parcel" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("parcel"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "person_support_session_read" ON "person" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("person"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "pqrs_support_session_read" ON "pqrs" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("pqrs"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "reservation_support_session_read" ON "reservation" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("reservation"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "sac_ticket_support_session_read" ON "sac_ticket" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("sac_ticket"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "security_incident_support_session_read" ON "security_incident" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("security_incident"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "unit_support_session_read" ON "unit" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("unit"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "unit_membership_support_session_read" ON "unit_membership" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("unit_membership"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "visitor_log_support_session_read" ON "visitor_log" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("visitor_log"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "work_task_support_session_read" ON "work_task" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("work_task"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "coproperties_support_session_read" ON "coproperties" AS PERMISSIVE FOR SELECT TO public USING (platform_support_session_active("coproperties"."id"));
