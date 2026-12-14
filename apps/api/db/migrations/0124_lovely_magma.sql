DROP POLICY "access_audit_log_tenant_isolation" ON "access_audit_log" CASCADE;--> statement-breakpoint
DROP TABLE "access_audit_log" CASCADE;--> statement-breakpoint
DROP POLICY "agent_mandates_tenant_isolation" ON "gaos_agent_mandates" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_agent_mandates" CASCADE;--> statement-breakpoint
DROP POLICY "ai_budget_tenant_isolation" ON "ai_budget" CASCADE;--> statement-breakpoint
DROP TABLE "ai_budget" CASCADE;--> statement-breakpoint
DROP POLICY "ai_run_tenant_isolation" ON "ai_run" CASCADE;--> statement-breakpoint
DROP TABLE "ai_run" CASCADE;--> statement-breakpoint
DROP POLICY "ai_runs_tenant_isolation" ON "gaos_ai_runs" CASCADE;--> statement-breakpoint
DROP POLICY "ai_runs_platform_kill_read" ON "gaos_ai_runs" CASCADE;--> statement-breakpoint
DROP POLICY "ai_runs_platform_kill_write" ON "gaos_ai_runs" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_ai_runs" CASCADE;--> statement-breakpoint
DROP POLICY "ai_tool_call_tenant_isolation" ON "ai_tool_call" CASCADE;--> statement-breakpoint
DROP TABLE "ai_tool_call" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_applied_event_tenant" ON "analytics_applied_event" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_applied_event" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_coverage_tenant" ON "analytics_coverage" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_coverage_portfolio_read" ON "analytics_coverage" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_coverage" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_fact_daily_tenant" ON "analytics_fact_daily" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_fact_daily_portfolio_read" ON "analytics_fact_daily" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_fact_daily" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_metric_def" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_metric_latest_tenant" ON "analytics_metric_latest" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_metric_latest_portfolio_read" ON "analytics_metric_latest" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_metric_latest" CASCADE;--> statement-breakpoint
DROP POLICY "analytics_projector_dlq_tenant" ON "analytics_projector_dlq" CASCADE;--> statement-breakpoint
DROP TABLE "analytics_projector_dlq" CASCADE;--> statement-breakpoint
DROP POLICY "announcement_tenant_isolation" ON "announcement" CASCADE;--> statement-breakpoint
DROP TABLE "announcement" CASCADE;--> statement-breakpoint
DROP POLICY "approval_tenant_isolation" ON "approval" CASCADE;--> statement-breakpoint
DROP TABLE "approval" CASCADE;--> statement-breakpoint
DROP POLICY "approval_consumption_tenant_isolation" ON "approval_consumption" CASCADE;--> statement-breakpoint
DROP TABLE "approval_consumption" CASCADE;--> statement-breakpoint
DROP POLICY "approval_requests_tenant_isolation" ON "gaos_approval_requests" CASCADE;--> statement-breakpoint
DROP POLICY "approval_requests_platform_expire_read" ON "gaos_approval_requests" CASCADE;--> statement-breakpoint
DROP POLICY "approval_requests_platform_expire_write" ON "gaos_approval_requests" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_approval_requests" CASCADE;--> statement-breakpoint
DROP POLICY "approval_vote_tenant_isolation" ON "approval_vote" CASCADE;--> statement-breakpoint
DROP TABLE "approval_vote" CASCADE;--> statement-breakpoint
DROP POLICY "asset_activity_tenant_isolation" ON "asset_activity" CASCADE;--> statement-breakpoint
DROP TABLE "asset_activity" CASCADE;--> statement-breakpoint
DROP POLICY "asset_decommission_approval_use_tenant_isolation" ON "asset_decommission_approval_use" CASCADE;--> statement-breakpoint
DROP TABLE "asset_decommission_approval_use" CASCADE;--> statement-breakpoint
DROP POLICY "asset_document_link_tenant_isolation" ON "asset_document_link" CASCADE;--> statement-breakpoint
DROP TABLE "asset_document_link" CASCADE;--> statement-breakpoint
DROP POLICY "asset_work_link_tenant_isolation" ON "asset_work_link" CASCADE;--> statement-breakpoint
DROP TABLE "asset_work_link" CASCADE;--> statement-breakpoint
DROP POLICY "assets_tenant_isolation" ON "assets" CASCADE;--> statement-breakpoint
DROP TABLE "assets" CASCADE;--> statement-breakpoint
DROP POLICY "audit_log_tenant_select" ON "audit_log" CASCADE;--> statement-breakpoint
DROP POLICY "audit_log_tenant_insert" ON "audit_log" CASCADE;--> statement-breakpoint
DROP TABLE "audit_log" CASCADE;--> statement-breakpoint
DROP POLICY "audit_log_head_tenant_isolation" ON "audit_log_head" CASCADE;--> statement-breakpoint
DROP TABLE "audit_log_head" CASCADE;--> statement-breakpoint
DROP POLICY "bid_opening_approvals_tenant_isolation" ON "bid_opening_approvals" CASCADE;--> statement-breakpoint
DROP TABLE "bid_opening_approvals" CASCADE;--> statement-breakpoint
DROP POLICY "bid_opening_index_owner_only" ON "bid_opening_index" CASCADE;--> statement-breakpoint
DROP TABLE "bid_opening_index" CASCADE;--> statement-breakpoint
DROP POLICY "bid_openings_tenant_isolation" ON "bid_openings" CASCADE;--> statement-breakpoint
DROP TABLE "bid_openings" CASCADE;--> statement-breakpoint
DROP POLICY "camera_tenant_isolation" ON "camera" CASCADE;--> statement-breakpoint
DROP TABLE "camera" CASCADE;--> statement-breakpoint
DROP POLICY "coefficient_value_tenant_isolation" ON "coefficient_value" CASCADE;--> statement-breakpoint
DROP TABLE "coefficient_value" CASCADE;--> statement-breakpoint
DROP POLICY "coefficient_version_tenant_isolation" ON "coefficient_version" CASCADE;--> statement-breakpoint
DROP TABLE "coefficient_version" CASCADE;--> statement-breakpoint
DROP POLICY "common_area_tenant_isolation" ON "common_area" CASCADE;--> statement-breakpoint
DROP TABLE "common_area" CASCADE;--> statement-breakpoint
DROP POLICY "contracts_tenant_isolation" ON "contracts" CASCADE;--> statement-breakpoint
DROP TABLE "contracts" CASCADE;--> statement-breakpoint
DROP POLICY "convivencia_case_tenant_isolation" ON "convivencia_case" CASCADE;--> statement-breakpoint
DROP TABLE "convivencia_case" CASCADE;--> statement-breakpoint
DROP POLICY "convivencia_descargo_tenant_isolation" ON "convivencia_descargo" CASCADE;--> statement-breakpoint
DROP TABLE "convivencia_descargo" CASCADE;--> statement-breakpoint
DROP POLICY "convivencia_event_tenant_isolation" ON "convivencia_event" CASCADE;--> statement-breakpoint
DROP TABLE "convivencia_event" CASCADE;--> statement-breakpoint
DROP POLICY "convivencia_hearing_tenant_isolation" ON "convivencia_hearing" CASCADE;--> statement-breakpoint
DROP TABLE "convivencia_hearing" CASCADE;--> statement-breakpoint
DROP POLICY "convivencia_sanction_tenant_isolation" ON "convivencia_sanction" CASCADE;--> statement-breakpoint
DROP TABLE "convivencia_sanction" CASCADE;--> statement-breakpoint
DROP POLICY "coproperties_tenant_isolation" ON "coproperties" CASCADE;--> statement-breakpoint
DROP POLICY "coproperties_platform_operator_read" ON "coproperties" CASCADE;--> statement-breakpoint
DROP TABLE "coproperties" CASCADE;--> statement-breakpoint
DROP POLICY "coproperty_management_tenant_read" ON "coproperty_management" CASCADE;--> statement-breakpoint
DROP POLICY "coproperty_management_owner_insert" ON "coproperty_management" CASCADE;--> statement-breakpoint
DROP POLICY "coproperty_management_company_update" ON "coproperty_management" CASCADE;--> statement-breakpoint
DROP POLICY "coproperty_management_coproperty_update" ON "coproperty_management" CASCADE;--> statement-breakpoint
DROP TABLE "coproperty_management" CASCADE;--> statement-breakpoint
DROP POLICY "document_access_log_tenant_isolation" ON "document_access_log" CASCADE;--> statement-breakpoint
DROP TABLE "document_access_log" CASCADE;--> statement-breakpoint
DROP POLICY "document_approval_use_tenant_isolation" ON "document_approval_use" CASCADE;--> statement-breakpoint
DROP TABLE "document_approval_use" CASCADE;--> statement-breakpoint
DROP POLICY "document_asset_tenant_isolation" ON "document_asset" CASCADE;--> statement-breakpoint
DROP TABLE "document_asset" CASCADE;--> statement-breakpoint
DROP POLICY "document_download_grant_tenant_isolation" ON "document_download_grant" CASCADE;--> statement-breakpoint
DROP TABLE "document_download_grant" CASCADE;--> statement-breakpoint
DROP POLICY "document_folder_tenant_isolation" ON "document_folder" CASCADE;--> statement-breakpoint
DROP TABLE "document_folder" CASCADE;--> statement-breakpoint
DROP POLICY "document_publication_tenant_isolation" ON "document_publication" CASCADE;--> statement-breakpoint
DROP TABLE "document_publication" CASCADE;--> statement-breakpoint
DROP POLICY "document_signature_request_tenant_isolation" ON "document_signature_request" CASCADE;--> statement-breakpoint
DROP TABLE "document_signature_request" CASCADE;--> statement-breakpoint
DROP POLICY "document_version_tenant_isolation" ON "document_version" CASCADE;--> statement-breakpoint
DROP TABLE "document_version" CASCADE;--> statement-breakpoint
DROP TABLE "edge_announce" CASCADE;--> statement-breakpoint
DROP POLICY "edge_device_tenant_isolation" ON "edge_device" CASCADE;--> statement-breakpoint
DROP TABLE "edge_device" CASCADE;--> statement-breakpoint
DROP POLICY "edge_event_tenant_isolation" ON "edge_event" CASCADE;--> statement-breakpoint
DROP TABLE "edge_event" CASCADE;--> statement-breakpoint
DROP POLICY "event_store_tenant_isolation" ON "event_store" CASCADE;--> statement-breakpoint
DROP TABLE "event_store" CASCADE;--> statement-breakpoint
DROP POLICY "fiscal_emission_number_tenant_isolation" ON "fiscal_emission_number" CASCADE;--> statement-breakpoint
DROP TABLE "fiscal_emission_number" CASCADE;--> statement-breakpoint
DROP POLICY "fiscal_numbering_range_tenant_isolation" ON "fiscal_numbering_range" CASCADE;--> statement-breakpoint
DROP TABLE "fiscal_numbering_range" CASCADE;--> statement-breakpoint
DROP POLICY "fraud_assessment_tenant_isolation" ON "fraud_assessment" CASCADE;--> statement-breakpoint
DROP TABLE "fraud_assessment" CASCADE;--> statement-breakpoint
DROP POLICY "fraud_audit_event_tenant_isolation" ON "fraud_audit_event" CASCADE;--> statement-breakpoint
DROP TABLE "fraud_audit_event" CASCADE;--> statement-breakpoint
DROP POLICY "fraud_council_consumption_tenant_isolation" ON "fraud_council_consumption" CASCADE;--> statement-breakpoint
DROP TABLE "fraud_council_consumption" CASCADE;--> statement-breakpoint
DROP POLICY "fraud_hold_tenant_isolation" ON "fraud_hold" CASCADE;--> statement-breakpoint
DROP TABLE "fraud_hold" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_approval_use_tenant_isolation" ON "insurance_approval_use" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_approval_use" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_claim_document_tenant_isolation" ON "insurance_claim_document" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_claim_document" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_claim_payment_tenant_isolation" ON "insurance_claim_payment" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_claim_payment" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_claim_tenant_isolation" ON "insurance_claim" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_claim" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_policy_tenant_isolation" ON "insurance_policy" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_policy" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_policy_alert_tenant_isolation" ON "insurance_policy_alert" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_policy_alert" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_policy_asset_tenant_isolation" ON "insurance_policy_asset" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_policy_asset" CASCADE;--> statement-breakpoint
DROP POLICY "insurance_risk_item_tenant_isolation" ON "insurance_risk_item" CASCADE;--> statement-breakpoint
DROP TABLE "insurance_risk_item" CASCADE;--> statement-breakpoint
DROP POLICY "intranet_event_tenant_isolation" ON "intranet_event" CASCADE;--> statement-breakpoint
DROP TABLE "intranet_event" CASCADE;--> statement-breakpoint
DROP POLICY "intranet_event_rsvp_tenant_isolation" ON "intranet_event_rsvp" CASCADE;--> statement-breakpoint
DROP TABLE "intranet_event_rsvp" CASCADE;--> statement-breakpoint
DROP POLICY "intranet_post_tenant_isolation" ON "intranet_post" CASCADE;--> statement-breakpoint
DROP TABLE "intranet_post" CASCADE;--> statement-breakpoint
DROP POLICY "intranet_post_audit_tenant_isolation" ON "intranet_post_audit" CASCADE;--> statement-breakpoint
DROP TABLE "intranet_post_audit" CASCADE;--> statement-breakpoint
DROP TABLE "jurisdiction_rule" CASCADE;--> statement-breakpoint
DROP POLICY "kill_switch_tenant_isolation" ON "gaos_kill_switch" CASCADE;--> statement-breakpoint
DROP POLICY "kill_switch_global_read" ON "gaos_kill_switch" CASCADE;--> statement-breakpoint
DROP POLICY "kill_switch_platform_write" ON "gaos_kill_switch" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_kill_switch" CASCADE;--> statement-breakpoint
DROP POLICY "kill_switch_audit_platform_read" ON "gaos_kill_switch_audit" CASCADE;--> statement-breakpoint
DROP POLICY "kill_switch_audit_platform_insert" ON "gaos_kill_switch_audit" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_kill_switch_audit" CASCADE;--> statement-breakpoint
DROP POLICY "management_companies_tenant_isolation" ON "management_companies" CASCADE;--> statement-breakpoint
DROP TABLE "management_companies" CASCADE;--> statement-breakpoint
DROP POLICY "membership_invitation_tenant_isolation" ON "membership_invitation" CASCADE;--> statement-breakpoint
DROP TABLE "membership_invitation" CASCADE;--> statement-breakpoint
DROP POLICY "memberships_self_select" ON "memberships" CASCADE;--> statement-breakpoint
DROP POLICY "memberships_tenant_isolation" ON "memberships" CASCADE;--> statement-breakpoint
DROP POLICY "memberships_active_link_insert" ON "memberships" CASCADE;--> statement-breakpoint
DROP POLICY "memberships_active_link_update" ON "memberships" CASCADE;--> statement-breakpoint
DROP TABLE "memberships" CASCADE;--> statement-breakpoint
DROP POLICY "move_policy_tenant_isolation" ON "move_policy" CASCADE;--> statement-breakpoint
DROP TABLE "move_policy" CASCADE;--> statement-breakpoint
DROP POLICY "move_request_tenant_isolation" ON "move_request" CASCADE;--> statement-breakpoint
DROP TABLE "move_request" CASCADE;--> statement-breakpoint
DROP POLICY "obligation_tenant_isolation" ON "obligation" CASCADE;--> statement-breakpoint
DROP TABLE "obligation" CASCADE;--> statement-breakpoint
DROP POLICY "oncall_contact_tenant_isolation" ON "oncall_contact" CASCADE;--> statement-breakpoint
DROP TABLE "oncall_contact" CASCADE;--> statement-breakpoint
DROP POLICY "oncall_contact_audit_tenant_isolation" ON "oncall_contact_audit" CASCADE;--> statement-breakpoint
DROP TABLE "oncall_contact_audit" CASCADE;--> statement-breakpoint
DROP POLICY "parcel_tenant_isolation" ON "parcel" CASCADE;--> statement-breakpoint
DROP TABLE "parcel" CASCADE;--> statement-breakpoint
DROP POLICY "parcel_event_tenant_isolation" ON "parcel_event" CASCADE;--> statement-breakpoint
DROP TABLE "parcel_event" CASCADE;--> statement-breakpoint
DROP POLICY "payment_intents_tenant_isolation" ON "payment_intents" CASCADE;--> statement-breakpoint
DROP TABLE "payment_intents" CASCADE;--> statement-breakpoint
DROP POLICY "person_tenant_isolation" ON "person" CASCADE;--> statement-breakpoint
DROP TABLE "person" CASCADE;--> statement-breakpoint
DROP POLICY "platform_role_grant_self_select" ON "platform_role_grant" CASCADE;--> statement-breakpoint
DROP TABLE "platform_role_grant" CASCADE;--> statement-breakpoint
DROP POLICY "poll_tenant_isolation" ON "poll" CASCADE;--> statement-breakpoint
DROP TABLE "poll" CASCADE;--> statement-breakpoint
DROP POLICY "poll_ballot_tenant_isolation" ON "poll_ballot" CASCADE;--> statement-breakpoint
DROP TABLE "poll_ballot" CASCADE;--> statement-breakpoint
DROP POLICY "poll_option_tenant_isolation" ON "poll_option" CASCADE;--> statement-breakpoint
DROP TABLE "poll_option" CASCADE;--> statement-breakpoint
DROP POLICY "poll_vote_tenant_isolation" ON "poll_vote" CASCADE;--> statement-breakpoint
DROP TABLE "poll_vote" CASCADE;--> statement-breakpoint
DROP POLICY "pqrs_tenant_isolation" ON "pqrs" CASCADE;--> statement-breakpoint
DROP TABLE "pqrs" CASCADE;--> statement-breakpoint
DROP POLICY "pqrs_event_tenant_isolation" ON "pqrs_event" CASCADE;--> statement-breakpoint
DROP TABLE "pqrs_event" CASCADE;--> statement-breakpoint
DROP POLICY "processed_event_tenant_isolation" ON "processed_event" CASCADE;--> statement-breakpoint
DROP TABLE "processed_event" CASCADE;--> statement-breakpoint
DROP POLICY "push_subscription_tenant_isolation" ON "push_subscription" CASCADE;--> statement-breakpoint
DROP TABLE "push_subscription" CASCADE;--> statement-breakpoint
DROP POLICY "recording_consent_tenant_isolation" ON "recording_consent" CASCADE;--> statement-breakpoint
DROP TABLE "recording_consent" CASCADE;--> statement-breakpoint
DROP POLICY "reservation_tenant_isolation" ON "reservation" CASCADE;--> statement-breakpoint
DROP TABLE "reservation" CASCADE;--> statement-breakpoint
DROP POLICY "sac_category_tenant_isolation" ON "sac_category" CASCADE;--> statement-breakpoint
DROP TABLE "sac_category" CASCADE;--> statement-breakpoint
DROP POLICY "sac_sla_policy_tenant_isolation" ON "sac_sla_policy" CASCADE;--> statement-breakpoint
DROP TABLE "sac_sla_policy" CASCADE;--> statement-breakpoint
DROP POLICY "sac_ticket_tenant_isolation" ON "sac_ticket" CASCADE;--> statement-breakpoint
DROP TABLE "sac_ticket" CASCADE;--> statement-breakpoint
DROP POLICY "sac_ticket_event_tenant_isolation" ON "sac_ticket_event" CASCADE;--> statement-breakpoint
DROP TABLE "sac_ticket_event" CASCADE;--> statement-breakpoint
DROP POLICY "security_alert_tenant_isolation" ON "security_alert" CASCADE;--> statement-breakpoint
DROP TABLE "security_alert" CASCADE;--> statement-breakpoint
DROP POLICY "security_incident_tenant_isolation" ON "security_incident" CASCADE;--> statement-breakpoint
DROP TABLE "security_incident" CASCADE;--> statement-breakpoint
DROP POLICY "space_node_tenant_isolation" ON "space_node" CASCADE;--> statement-breakpoint
DROP TABLE "space_node" CASCADE;--> statement-breakpoint
DROP POLICY "staff_assignment_tenant_isolation" ON "staff_assignments" CASCADE;--> statement-breakpoint
DROP TABLE "staff_assignments" CASCADE;--> statement-breakpoint
DROP POLICY "staff_change_log_tenant_isolation" ON "staff_change_log" CASCADE;--> statement-breakpoint
DROP TABLE "staff_change_log" CASCADE;--> statement-breakpoint
DROP POLICY "staff_member_tenant_isolation" ON "staff_members" CASCADE;--> statement-breakpoint
DROP TABLE "staff_members" CASCADE;--> statement-breakpoint
DROP POLICY "staff_role_catalog_tenant_isolation" ON "staff_role_catalog" CASCADE;--> statement-breakpoint
DROP TABLE "staff_role_catalog" CASCADE;--> statement-breakpoint
DROP POLICY "staff_team_tenant_isolation" ON "staff_teams" CASCADE;--> statement-breakpoint
DROP TABLE "staff_teams" CASCADE;--> statement-breakpoint
DROP POLICY "time_entry_tenant_isolation" ON "time_entries" CASCADE;--> statement-breakpoint
DROP TABLE "time_entries" CASCADE;--> statement-breakpoint
DROP POLICY "tool_calls_tenant_isolation" ON "gaos_tool_calls" CASCADE;--> statement-breakpoint
DROP TABLE "gaos_tool_calls" CASCADE;--> statement-breakpoint
DROP TABLE "unit_kind" CASCADE;--> statement-breakpoint
DROP POLICY "unit_membership_tenant_isolation" ON "unit_membership" CASCADE;--> statement-breakpoint
DROP TABLE "unit_membership" CASCADE;--> statement-breakpoint
DROP POLICY "unit_tenant_isolation" ON "unit" CASCADE;--> statement-breakpoint
DROP TABLE "unit" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_accounts_self" ON "vendor_accounts" CASCADE;--> statement-breakpoint
DROP TABLE "vendor_accounts" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_bid_integrity_alerts_tenant_isolation" ON "vendor_bid_integrity_alerts" CASCADE;--> statement-breakpoint
DROP TABLE "vendor_bid_integrity_alerts" CASCADE;--> statement-breakpoint
DROP TABLE "vendor_bid_seal_keys" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_bids_tenant_isolation" ON "vendor_bids" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_bids_hidden_until_opened" ON "vendor_bids" CASCADE;--> statement-breakpoint
DROP TABLE "vendor_bids" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_invitation_tenant_isolation" ON "vendor_invitations" CASCADE;--> statement-breakpoint
DROP POLICY "vendor_invitation_token_lookup" ON "vendor_invitations" CASCADE;--> statement-breakpoint
DROP TABLE "vendor_invitations" CASCADE;--> statement-breakpoint
DROP POLICY "vendors_tenant_isolation" ON "vendors" CASCADE;--> statement-breakpoint
DROP TABLE "vendors" CASCADE;--> statement-breakpoint
DROP POLICY "visitor_log_tenant_isolation" ON "visitor_log" CASCADE;--> statement-breakpoint
DROP TABLE "visitor_log" CASCADE;--> statement-breakpoint
DROP POLICY "walkie_channel_member_tenant_isolation" ON "walkie_channel_member" CASCADE;--> statement-breakpoint
DROP TABLE "walkie_channel_member" CASCADE;--> statement-breakpoint
DROP POLICY "walkie_channel_tenant_isolation" ON "walkie_channel" CASCADE;--> statement-breakpoint
DROP TABLE "walkie_channel" CASCADE;--> statement-breakpoint
DROP POLICY "wifi_credential_tenant_isolation" ON "wifi_credential" CASCADE;--> statement-breakpoint
DROP TABLE "wifi_credential" CASCADE;--> statement-breakpoint
DROP POLICY "wifi_event_credential_tenant_isolation" ON "wifi_event_credential" CASCADE;--> statement-breakpoint
DROP TABLE "wifi_event_credential" CASCADE;--> statement-breakpoint
DROP POLICY "wifi_nas_device_tenant_isolation" ON "wifi_nas_device" CASCADE;--> statement-breakpoint
DROP TABLE "wifi_nas_device" CASCADE;--> statement-breakpoint
DROP TABLE "wompi_webhook_events" CASCADE;--> statement-breakpoint
DROP POLICY "work_task_tenant_isolation" ON "work_task" CASCADE;--> statement-breakpoint
DROP TABLE "work_task" CASCADE;--> statement-breakpoint
DROP POLICY "work_task_event_tenant_isolation" ON "work_task_event" CASCADE;--> statement-breakpoint
DROP TABLE "work_task_event" CASCADE;--> statement-breakpoint
DROP TABLE "account" CASCADE;--> statement-breakpoint
DROP TABLE "rate_limit" CASCADE;--> statement-breakpoint
DROP TABLE "session" CASCADE;--> statement-breakpoint
DROP TABLE "two_factor" CASCADE;--> statement-breakpoint
DROP TABLE "user" CASCADE;--> statement-breakpoint
DROP TABLE "verification" CASCADE;--> statement-breakpoint
DROP SEQUENCE "public"."pqrs_id_seq";--> statement-breakpoint
DROP SEQUENCE "public"."reservation_id_seq";--> statement-breakpoint
DROP SEQUENCE "public"."security_incident_id_seq";