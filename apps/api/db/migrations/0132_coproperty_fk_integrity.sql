-- #291 tenant-key integrity: direct FK from coproperty_id to coproperties(id) on the tenant
-- tables that had none. Hand-written (not drizzle-kit generate): the snapshot chain has pre-existing
-- drift, so the snapshot for this migration is regenerated in the queue turn from the main head.
--
-- Two steps per FK, as recommended in docs/engineering/banco-de-dados/rls-e-roles.md:
--   ADD CONSTRAINT ... NOT VALID takes a brief catalog lock and does not scan the table;
--   VALIDATE CONSTRAINT then scans with SHARE UPDATE EXCLUSIVE, which does not block writes.
-- The drizzle migrator runs one file in a single transaction, so when applied by db:migrate the ADD
-- lock is held through VALIDATE; run the two statements in separate transactions (as the doc shows)
-- to get the lock reduction in production.
-- A foreign-key check is never filtered by row-level security, so an orphan coproperty_id fails
-- VALIDATE instead of being hidden by a tenant policy: list the orphans and decide per table (fix the
-- id, remove per retention or keep a documented exception) before retrying; never delete in bulk.
--
-- ON DELETE restrict: tenant data is not removed by deleting its coproperty. Tables that must
-- disappear with their parent already cascade through their composite FK.
ALTER TABLE "unit_membership" ADD CONSTRAINT "unit_membership_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "unit_membership" VALIDATE CONSTRAINT "unit_membership_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "coefficient_value" ADD CONSTRAINT "coefficient_value_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "coefficient_value" VALIDATE CONSTRAINT "coefficient_value_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "approval" VALIDATE CONSTRAINT "approval_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "approval_vote" ADD CONSTRAINT "approval_vote_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "approval_vote" VALIDATE CONSTRAINT "approval_vote_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "approval_consumption" ADD CONSTRAINT "approval_consumption_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "approval_consumption" VALIDATE CONSTRAINT "approval_consumption_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "obligation" ADD CONSTRAINT "obligation_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "obligation" VALIDATE CONSTRAINT "obligation_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "pqrs" VALIDATE CONSTRAINT "pqrs_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "common_area" ADD CONSTRAINT "common_area_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "common_area" VALIDATE CONSTRAINT "common_area_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "reservation" VALIDATE CONSTRAINT "reservation_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "work_task" ADD CONSTRAINT "work_task_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "work_task" VALIDATE CONSTRAINT "work_task_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "security_incident" ADD CONSTRAINT "security_incident_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "security_incident" VALIDATE CONSTRAINT "security_incident_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "sac_ticket" ADD CONSTRAINT "sac_ticket_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "sac_ticket" VALIDATE CONSTRAINT "sac_ticket_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "visitor_log" ADD CONSTRAINT "visitor_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "visitor_log" VALIDATE CONSTRAINT "visitor_log_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "work_task_event" ADD CONSTRAINT "work_task_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "work_task_event" VALIDATE CONSTRAINT "work_task_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "poll" ADD CONSTRAINT "poll_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "poll" VALIDATE CONSTRAINT "poll_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "poll_option" ADD CONSTRAINT "poll_option_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "poll_option" VALIDATE CONSTRAINT "poll_option_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "poll_vote" ADD CONSTRAINT "poll_vote_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "poll_vote" VALIDATE CONSTRAINT "poll_vote_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "poll_ballot" ADD CONSTRAINT "poll_ballot_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "poll_ballot" VALIDATE CONSTRAINT "poll_ballot_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "announcement" VALIDATE CONSTRAINT "announcement_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "processed_event" ADD CONSTRAINT "processed_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "processed_event" VALIDATE CONSTRAINT "processed_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "move_request" ADD CONSTRAINT "move_request_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "move_request" VALIDATE CONSTRAINT "move_request_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "ai_budget" ADD CONSTRAINT "ai_budget_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "ai_budget" VALIDATE CONSTRAINT "ai_budget_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "ai_run" ADD CONSTRAINT "ai_run_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "ai_run" VALIDATE CONSTRAINT "ai_run_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "ai_tool_call" ADD CONSTRAINT "ai_tool_call_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "ai_tool_call" VALIDATE CONSTRAINT "ai_tool_call_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "pqrs_event" ADD CONSTRAINT "pqrs_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "pqrs_event" VALIDATE CONSTRAINT "pqrs_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "convivencia_hearing" ADD CONSTRAINT "convivencia_hearing_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "convivencia_hearing" VALIDATE CONSTRAINT "convivencia_hearing_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "convivencia_descargo" ADD CONSTRAINT "convivencia_descargo_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "convivencia_descargo" VALIDATE CONSTRAINT "convivencia_descargo_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "convivencia_sanction" ADD CONSTRAINT "convivencia_sanction_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "convivencia_sanction" VALIDATE CONSTRAINT "convivencia_sanction_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "convivencia_event" ADD CONSTRAINT "convivencia_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "convivencia_event" VALIDATE CONSTRAINT "convivencia_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "sac_ticket_event" ADD CONSTRAINT "sac_ticket_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "sac_ticket_event" VALIDATE CONSTRAINT "sac_ticket_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "sac_sla_policy" ADD CONSTRAINT "sac_sla_policy_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "sac_sla_policy" VALIDATE CONSTRAINT "sac_sla_policy_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "sac_category" ADD CONSTRAINT "sac_category_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "sac_category" VALIDATE CONSTRAINT "sac_category_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "parcel" ADD CONSTRAINT "parcel_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "parcel" VALIDATE CONSTRAINT "parcel_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "parcel_event" ADD CONSTRAINT "parcel_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "parcel_event" VALIDATE CONSTRAINT "parcel_event_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "visitor_doc_key" ADD CONSTRAINT "visitor_doc_key_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "visitor_doc_key" VALIDATE CONSTRAINT "visitor_doc_key_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "visits" ADD CONSTRAINT "visits_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "visits" VALIDATE CONSTRAINT "visits_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "visit_events" ADD CONSTRAINT "visit_events_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "visit_events" VALIDATE CONSTRAINT "visit_events_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "access_codes" ADD CONSTRAINT "access_codes_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "access_codes" VALIDATE CONSTRAINT "access_codes_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "approval_record" ADD CONSTRAINT "approval_record_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "approval_record" VALIDATE CONSTRAINT "approval_record_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "approval_request" ADD CONSTRAINT "approval_request_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "approval_request" VALIDATE CONSTRAINT "approval_request_coproperty_id_coproperties_id_fk";--> statement-breakpoint
ALTER TABLE "reservation_blackout" ADD CONSTRAINT "reservation_blackout_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "reservation_blackout" VALIDATE CONSTRAINT "reservation_blackout_coproperty_id_coproperties_id_fk";--> statement-breakpoint
