-- Security/RLS batch RF-161..RF-167 (#433, #434, #435, #436, #437, #438, #439), queue slot 0144 after 0143.
-- Rule C (decision #634) checked in this PR: every new policy is TO gestiaph_app, never TO public. The only
-- exceptions are the two owner-insert policies below (TO gestiaph_owner): their writers are the owner
-- connection itself (seed/ops for platform_role_grant; the SECURITY DEFINER wompi_record_event for
-- wompi_webhook_events), the same exception shape as coproperty_management_owner_insert (0084).
-- RF-165 (#437) has no SQL here: it is the 0047 snapshot prevId repair plus the journal/snapshot guards in
-- scripts/check-migration-journal.mjs (see the PR body).

-- RF-161 (#433): FORCE ROW LEVEL SECURITY where it was missing. coproperties and management_companies were
-- forced in 0084; platform_role_grant and wompi_webhook_events still let the owner bypass their policies.
-- Under FORCE the owner needs an INSERT policy for its two legitimate write paths; the app role gains
-- nothing (SELECT-only self policy on grants, no grant at all on wompi_webhook_events: deny-all preserved).
ALTER TABLE "platform_role_grant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "wompi_webhook_events" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_role_grant_owner_insert" ON "platform_role_grant" AS PERMISSIVE FOR INSERT TO gestiaph_owner WITH CHECK (true);--> statement-breakpoint
CREATE POLICY "wompi_webhook_events_owner_insert" ON "wompi_webhook_events" AS PERMISSIVE FOR INSERT TO gestiaph_owner WITH CHECK (true);--> statement-breakpoint
-- The definer's INSERT ... ON CONFLICT DO NOTHING also needs the conflicting row visible under a SELECT
-- policy (verified against Postgres: without it the first delivery fails 42501 WITH CHECK). Owner-only;
-- the app role still has no grant and no policy on this table.
CREATE POLICY "wompi_webhook_events_owner_select" ON "wompi_webhook_events" AS PERMISSIVE FOR SELECT TO gestiaph_owner USING (true);--> statement-breakpoint

-- RF-162 (#434): every live SECURITY DEFINER function pins search_path with pg_temp LAST, so a caller's
-- temporary schema cannot shadow public/pg_catalog objects (wompi_record_event had search_path = public
-- only; six later definers omitted pg_temp). platform_support_session_active is INVOKER but evaluated
-- inside ~120 RLS policies, so it pins the same path: without it, a pg_temp table named
-- platform_support_session could forge a support session for the caller's own session. Other proconfig
-- entries (lock_timeout, ...) are preserved by ALTER FUNCTION ... SET.
ALTER FUNCTION "wompi_record_event"(text, text, text, text, jsonb) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "platform_support_session_active"(uuid) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "analytics_portfolio_ids"() SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "app_enter_tenant_scope"(text, uuid) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "gaos_platform_usage"(timestamptz, timestamptz) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "platform_accept_admin_invitation"(text, text, text, text, text, text, text, text) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "platform_pilot_lead_submit"(text, text, text, integer, text, text) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "platform_tenant_counts"(uuid) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
-- The invitation token GUC stays armed until the transaction ends (0020): after the lookup, the rest of
-- the caller's transaction could read that invitation row through membership_invitation_token_lookup.
-- Clear it before returning (rows are already emitted by RETURN NEXT).
CREATE OR REPLACE FUNCTION "membership_invitation_by_token"(p_token_hash text)
RETURNS SETOF "membership_invitation"
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE r "membership_invitation";
BEGIN
  PERFORM set_config('app.invitation_token_hash', p_token_hash, true);
  FOR r IN SELECT * FROM membership_invitation WHERE token_hash = p_token_hash LOOP
    RETURN NEXT r;
  END LOOP;
  PERFORM set_config('app.invitation_token_hash', '', true);
  RETURN;
END;
$$;--> statement-breakpoint

-- RF-163 (#435): *_support_session_read coverage for tenant tables created after 0025 (which covered only
-- the 0020 set). Same shape as 0025, rule C: TO gestiaph_app, predicate platform_support_session_active.
-- Excluded on purpose (enforced with reasons by rls-inventory.test.ts): credential/secret rows
-- (wifi_credential, wifi_event_credential, wifi_nas_device, push_subscription, access_codes,
-- visitor_doc_key), OTP/seal material (sign_signer, sign_evidence), DEFINER-only tables without an app
-- grant (bid_opening_index, vendor_invitations), the no-RLS relay tables, platform_support_session
-- itself (own operator policies), analytics aggregates (portfolio policies govern them) and the
-- agent/AI runtime tables (gaos_*/ai_*: operator policies govern, payloads can carry tenant PII).
CREATE POLICY "announcement_support_session_read" ON "announcement" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("announcement"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "approval_consumption_support_session_read" ON "approval_consumption" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("approval_consumption"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "approval_record_support_session_read" ON "approval_record" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("approval_record"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "approval_request_support_session_read" ON "approval_request" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("approval_request"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "assembly_support_session_read" ON "assembly" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("assembly"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "assembly_item_support_session_read" ON "assembly_item" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("assembly_item"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "assembly_vote_support_session_read" ON "assembly_vote" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("assembly_vote"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "asset_activity_support_session_read" ON "asset_activity" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("asset_activity"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "asset_decommission_approval_use_support_session_read" ON "asset_decommission_approval_use" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("asset_decommission_approval_use"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "asset_document_link_support_session_read" ON "asset_document_link" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("asset_document_link"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "asset_work_link_support_session_read" ON "asset_work_link" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("asset_work_link"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "assets_support_session_read" ON "assets" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("assets"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "attendance_exceptions_support_session_read" ON "attendance_exceptions" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("attendance_exceptions"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "attendance_policies_support_session_read" ON "attendance_policies" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("attendance_policies"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "attendance_posts_support_session_read" ON "attendance_posts" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("attendance_posts"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "attendance_shifts_support_session_read" ON "attendance_shifts" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("attendance_shifts"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "audit_log_support_session_read" ON "audit_log" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("audit_log"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "audit_log_head_support_session_read" ON "audit_log_head" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("audit_log_head"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "bid_opening_approvals_support_session_read" ON "bid_opening_approvals" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("bid_opening_approvals"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "bid_openings_support_session_read" ON "bid_openings" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("bid_openings"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "billing_charge_support_session_read" ON "billing_charge" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("billing_charge"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "camera_support_session_read" ON "camera" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("camera"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "contact_preference_support_session_read" ON "contact_preference" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("contact_preference"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "contracts_support_session_read" ON "contracts" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("contracts"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "convivencia_case_support_session_read" ON "convivencia_case" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("convivencia_case"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "convivencia_descargo_support_session_read" ON "convivencia_descargo" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("convivencia_descargo"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "convivencia_event_support_session_read" ON "convivencia_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("convivencia_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "convivencia_hearing_support_session_read" ON "convivencia_hearing" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("convivencia_hearing"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "convivencia_sanction_support_session_read" ON "convivencia_sanction" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("convivencia_sanction"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "delivery_attempt_support_session_read" ON "delivery_attempt" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("delivery_attempt"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_access_log_support_session_read" ON "document_access_log" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_access_log"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_approval_use_support_session_read" ON "document_approval_use" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_approval_use"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_asset_support_session_read" ON "document_asset" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_asset"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_download_grant_support_session_read" ON "document_download_grant" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_download_grant"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_folder_support_session_read" ON "document_folder" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_folder"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_publication_support_session_read" ON "document_publication" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_publication"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_signature_request_support_session_read" ON "document_signature_request" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_signature_request"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "document_version_support_session_read" ON "document_version" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("document_version"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "edge_device_support_session_read" ON "edge_device" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("edge_device"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "edge_event_support_session_read" ON "edge_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("edge_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fiscal_emission_number_support_session_read" ON "fiscal_emission_number" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fiscal_emission_number"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fiscal_numbering_range_support_session_read" ON "fiscal_numbering_range" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fiscal_numbering_range"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fiscal_queue_item_support_session_read" ON "fiscal_queue_item" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fiscal_queue_item"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fraud_assessment_support_session_read" ON "fraud_assessment" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fraud_assessment"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fraud_audit_event_support_session_read" ON "fraud_audit_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fraud_audit_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fraud_council_consumption_support_session_read" ON "fraud_council_consumption" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fraud_council_consumption"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "fraud_hold_support_session_read" ON "fraud_hold" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("fraud_hold"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_approval_use_support_session_read" ON "insurance_approval_use" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_approval_use"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_claim_support_session_read" ON "insurance_claim" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_claim"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_claim_document_support_session_read" ON "insurance_claim_document" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_claim_document"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_claim_payment_support_session_read" ON "insurance_claim_payment" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_claim_payment"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_policy_support_session_read" ON "insurance_policy" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_policy"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_policy_alert_support_session_read" ON "insurance_policy_alert" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_policy_alert"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_policy_asset_support_session_read" ON "insurance_policy_asset" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_policy_asset"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "insurance_risk_item_support_session_read" ON "insurance_risk_item" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("insurance_risk_item"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "intranet_event_support_session_read" ON "intranet_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("intranet_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "intranet_event_rsvp_support_session_read" ON "intranet_event_rsvp" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("intranet_event_rsvp"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "intranet_post_support_session_read" ON "intranet_post" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("intranet_post"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "intranet_post_audit_support_session_read" ON "intranet_post_audit" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("intranet_post_audit"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "move_policy_support_session_read" ON "move_policy" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("move_policy"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "move_request_support_session_read" ON "move_request" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("move_request"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "notification_request_support_session_read" ON "notification_request" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("notification_request"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "oncall_contact_support_session_read" ON "oncall_contact" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("oncall_contact"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "oncall_contact_audit_support_session_read" ON "oncall_contact_audit" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("oncall_contact_audit"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "overtime_pre_approvals_support_session_read" ON "overtime_pre_approvals" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("overtime_pre_approvals"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "parcel_event_support_session_read" ON "parcel_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("parcel_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "payment_allocation_support_session_read" ON "payment_allocation" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("payment_allocation"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "payment_intents_support_session_read" ON "payment_intents" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("payment_intents"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "payment_settlement_support_session_read" ON "payment_settlement" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("payment_settlement"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "poll_support_session_read" ON "poll" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("poll"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "poll_ballot_support_session_read" ON "poll_ballot" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("poll_ballot"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "poll_option_support_session_read" ON "poll_option" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("poll_option"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "poll_vote_support_session_read" ON "poll_vote" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("poll_vote"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "pqrs_event_support_session_read" ON "pqrs_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("pqrs_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "processed_event_support_session_read" ON "processed_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("processed_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "recording_consent_support_session_read" ON "recording_consent" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("recording_consent"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "reservation_blackout_support_session_read" ON "reservation_blackout" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("reservation_blackout"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "sac_category_support_session_read" ON "sac_category" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("sac_category"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "sac_sla_policy_support_session_read" ON "sac_sla_policy" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("sac_sla_policy"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "sac_ticket_event_support_session_read" ON "sac_ticket_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("sac_ticket_event"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "security_alert_support_session_read" ON "security_alert" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("security_alert"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "sign_envelope_support_session_read" ON "sign_envelope" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("sign_envelope"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "space_node_support_session_read" ON "space_node" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("space_node"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "staff_assignments_support_session_read" ON "staff_assignments" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("staff_assignments"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "staff_change_log_support_session_read" ON "staff_change_log" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("staff_change_log"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "staff_members_support_session_read" ON "staff_members" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("staff_members"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "staff_role_catalog_support_session_read" ON "staff_role_catalog" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("staff_role_catalog"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "staff_teams_support_session_read" ON "staff_teams" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("staff_teams"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "time_entries_support_session_read" ON "time_entries" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("time_entries"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "vendor_bid_integrity_alerts_support_session_read" ON "vendor_bid_integrity_alerts" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("vendor_bid_integrity_alerts"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "vendor_bids_support_session_read" ON "vendor_bids" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("vendor_bids"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "vendors_support_session_read" ON "vendors" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("vendors"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "visit_events_support_session_read" ON "visit_events" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("visit_events"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "visits_support_session_read" ON "visits" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("visits"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "walkie_channel_support_session_read" ON "walkie_channel" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("walkie_channel"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "walkie_channel_member_support_session_read" ON "walkie_channel_member" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("walkie_channel_member"."coproperty_id"));--> statement-breakpoint
CREATE POLICY "work_task_event_support_session_read" ON "work_task_event" AS PERMISSIVE FOR SELECT TO gestiaph_app USING (platform_support_session_active("work_task_event"."coproperty_id"));--> statement-breakpoint

-- RF-164 (#436): indexes behind the enumerated FKs/cascades and the coproperty_id tenant predicate.
-- Plain CREATE INDEX (drizzle migrations run in a transaction; CONCURRENTLY is not available there).
CREATE INDEX IF NOT EXISTS "push_subscription_coproperty_user_idx" ON "push_subscription" USING btree ("coproperty_id","user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coefficient_value_coproperty_version_idx" ON "coefficient_value" USING btree ("coproperty_id","version_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "edge_event_device_coproperty_idx" ON "edge_event" USING btree ("device_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "edge_event_camera_coproperty_idx" ON "edge_event" USING btree ("camera_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "unit_membership_person_coproperty_idx" ON "unit_membership" USING btree ("person_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "unit_coproperty_node_idx" ON "unit" USING btree ("coproperty_id","node_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reservation_area_idx" ON "reservation" USING btree ("coproperty_id","area_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "wifi_credential_user_coproperty_idx" ON "wifi_credential" USING btree ("user_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "recording_consent_user_coproperty_idx" ON "recording_consent" USING btree ("user_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "security_alert_raised_by_coproperty_idx" ON "security_alert" USING btree ("raised_by_user_id","coproperty_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "memberships_management_company_idx" ON "memberships" USING btree ("management_company_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "membership_invitation_management_company_idx" ON "membership_invitation" USING btree ("management_company_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "coproperty_management_coproperty_company_idx" ON "coproperty_management" USING btree ("coproperty_id","management_company_id");--> statement-breakpoint

-- RF-166 (#438): a user id stored inside a tenant must name a member of that same coproperty. Composite
-- FKs to memberships(user_id, coproperty_id) (PK exists since 0001; the (coproperty_id, user_id) unique
-- since 0101). NOT VALID: legacy rows keep working, new writes are enforced from this migration on (the
-- same rollout shape as 0132); tightening with VALIDATE is a follow-up after a data cleanup pass.
-- ON DELETE mirrors each table's existing user FK: cascade where the user FK already cascades
-- (push, recording consent, security alert), restrict where it restricts (wifi) and for the assignable
-- user columns (work task, pqrs, SAC), whose removal must not silently lose the assignment.
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_assignee_member_fk" FOREIGN KEY ("assignee_user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_assignee_member_fk" FOREIGN KEY ("assignee_user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_assignee_member_fk" FOREIGN KEY ("assignee_user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "wifi_credential" ADD CONSTRAINT "wifi_credential_user_member_fk" FOREIGN KEY ("user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "push_subscription" ADD CONSTRAINT "push_subscription_user_member_fk" FOREIGN KEY ("user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE cascade ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "recording_consent" ADD CONSTRAINT "recording_consent_user_member_fk" FOREIGN KEY ("user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE cascade ON UPDATE no action NOT VALID;--> statement-breakpoint
-- Adjacent inventory fix (G-TENANT 1e): payment_settlement/payment_allocation were created by 0135 after
-- the 0132 tenant-FK sweep and never got the direct coproperty FK their siblings have. NOT VALID, same rollout.
ALTER TABLE "payment_settlement" ADD CONSTRAINT "payment_settlement_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "payment_allocation" ADD CONSTRAINT "payment_allocation_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "security_alert" ADD CONSTRAINT "security_alert_raised_by_member_fk" FOREIGN KEY ("raised_by_user_id","coproperty_id") REFERENCES "public"."memberships"("user_id","coproperty_id") ON DELETE cascade ON UPDATE no action NOT VALID;--> statement-breakpoint

-- RF-167 (#439): generated text ids come from a random source now. The global sequences let any tenant
-- infer other tenants' creation volume from the gaps between its own ids (pqrs-NNN, res-NNN, inc-NNN).
-- Existing rows keep their ids; only the defaults change, then the sequences are dropped. The PQRS human
-- reference remains the per-coproperty radicado_number.
ALTER TABLE "pqrs" ALTER COLUMN "id" SET DEFAULT 'pqrs-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);--> statement-breakpoint
ALTER TABLE "reservation" ALTER COLUMN "id" SET DEFAULT 'res-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);--> statement-breakpoint
ALTER TABLE "security_incident" ALTER COLUMN "id" SET DEFAULT 'inc-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);--> statement-breakpoint
DROP SEQUENCE "public"."pqrs_id_seq";--> statement-breakpoint
DROP SEQUENCE "public"."reservation_id_seq";--> statement-breakpoint
DROP SEQUENCE "public"."security_incident_id_seq";
