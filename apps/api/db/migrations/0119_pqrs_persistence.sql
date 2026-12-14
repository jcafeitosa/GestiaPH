-- M5 PQRS persistence (docs/specs/modulos/M5-pqrs.md, sections 5, 6, 7; backlog M5-1, M5-3, M5-7, M5-8).
-- Adds the case lifecycle columns to pqrs (receipt and due-date snapshots, requester and unit, assignee, final answer,
-- escalation) and the append-only history pqrs_event. Tenant tables keep ENABLE + FORCE RLS on coproperty_id.
--
-- [RESOLVIDO-PROVISORIO, revisao juridica pendente] response_days_business is a snapshot of the provisional default of
-- docs/product/matriz-pqrs-tipos-plazos.md (PET/QUE/REC 15, SUG 30, DEN 10, ACC 5, PAG 10, ASM 20, DAT 10). Only the
-- asesor can confirm these values (D-5, Q-1). Rows created before this migration are fixture rows: they take the
-- default of their type and keep due_at NULL, because the Colombia holiday calendar is not computed in SQL.
-- The due date is never exposed by the API until the matriz is approved (C-2).

-- 1. Case columns --------------------------------------------------------------------------------------------------
ALTER TABLE "pqrs" ADD COLUMN "received_at" timestamp with time zone;--> statement-breakpoint
UPDATE "pqrs" SET "received_at" = "created_at" WHERE "received_at" IS NULL;--> statement-breakpoint
ALTER TABLE "pqrs" ALTER COLUMN "received_at" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "response_days_business" integer;--> statement-breakpoint
UPDATE "pqrs" SET "response_days_business" = CASE "type_code"
	WHEN 'PQRS-SUG' THEN 30
	WHEN 'PQRS-DEN' THEN 10
	WHEN 'PQRS-ACC' THEN 5
	WHEN 'PQRS-PAG' THEN 10
	WHEN 'PQRS-ASM' THEN 20
	WHEN 'PQRS-DAT' THEN 10
	ELSE 15
END
WHERE "response_days_business" IS NULL;--> statement-breakpoint
ALTER TABLE "pqrs" ALTER COLUMN "response_days_business" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_response_days_business_check" CHECK ("pqrs"."response_days_business" >= 1);--> statement-breakpoint
-- Business-day due date in the local (America/Bogota) calendar, computed by pqrs-policy.ts at radicado time.
ALTER TABLE "pqrs" ADD COLUMN "due_at" date;--> statement-breakpoint
-- User ids carry no FK, same as approval_vote and recording_consent: dev-auth users are not rows of "user", and the
-- case history must outlive account deletion.
ALTER TABLE "pqrs" ADD COLUMN "requester_user_id" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "unit_id" uuid;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_unit_fk" FOREIGN KEY ("unit_id", "coproperty_id") REFERENCES "unit"("id", "coproperty_id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "assignee_user_id" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "answer_text" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "answered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "answered_by_user_id" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_answer_text_check" CHECK ("pqrs"."answer_text" IS NULL OR char_length("pqrs"."answer_text") BETWEEN 1 AND 10000);--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_answer_consistency_check" CHECK (("pqrs"."answer_text" IS NULL) = ("pqrs"."answered_at" IS NULL) AND ("pqrs"."answered_at" IS NULL) = ("pqrs"."answered_by_user_id" IS NULL));--> statement-breakpoint
-- Escalation to another module (never M5 itself): the case keeps its M5 radicado (D-1, D-2).
ALTER TABLE "pqrs" ADD COLUMN "escalation_target" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "escalated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "pqrs" ADD COLUMN "escalated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_escalation_target_check" CHECK ("pqrs"."escalation_target" IS NULL OR "pqrs"."escalation_target" IN ('M11', 'M21', 'M25', 'M33'));--> statement-breakpoint
ALTER TABLE "pqrs" ADD CONSTRAINT "pqrs_escalation_consistency_check" CHECK (("pqrs"."escalation_target" IS NULL) = ("pqrs"."escalated_at" IS NULL) AND ("pqrs"."escalated_at" IS NULL) = ("pqrs"."escalated_by_user_id" IS NULL));--> statement-breakpoint
CREATE INDEX "pqrs_coproperty_requester_idx" ON "pqrs" ("coproperty_id", "requester_user_id");--> statement-breakpoint

-- 2. Append-only history -------------------------------------------------------------------------------------------
CREATE TABLE "pqrs_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"pqrs_id" text NOT NULL,
	"kind" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"actor_user_id" text NOT NULL,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pqrs_event_pqrs_fk" FOREIGN KEY ("coproperty_id", "pqrs_id") REFERENCES "pqrs"("coproperty_id", "id") ON DELETE RESTRICT,
	CONSTRAINT "pqrs_event_kind_check" CHECK ("pqrs_event"."kind" IN ('created', 'status_changed', 'assigned', 'escalated', 'answered')),
	CONSTRAINT "pqrs_event_status_check" CHECK (
		("pqrs_event"."from_status" IS NULL OR "pqrs_event"."from_status" IN ('open', 'in_progress', 'closed'))
		AND ("pqrs_event"."to_status" IS NULL OR "pqrs_event"."to_status" IN ('open', 'in_progress', 'closed'))
	),
	CONSTRAINT "pqrs_event_detail_check" CHECK (jsonb_typeof("pqrs_event"."detail") = 'object')
);--> statement-breakpoint
CREATE INDEX "pqrs_event_case_idx" ON "pqrs_event" ("coproperty_id", "pqrs_id", "seq");--> statement-breakpoint
ALTER TABLE "pqrs_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pqrs_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "pqrs_event_tenant_isolation" ON "pqrs_event" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("pqrs_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("pqrs_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only, same pattern as event_store (migration 0004): no UPDATE or DELETE, for any role.
CREATE OR REPLACE FUNCTION "pqrs_event_immutable"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'pqrs_event is append-only: % is not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "pqrs_event_immutable" BEFORE UPDATE OR DELETE ON "pqrs_event"
	FOR EACH ROW EXECUTE FUNCTION "pqrs_event_immutable"();--> statement-breakpoint

-- 3. Least privilege for gestiaph_app ------------------------------------------------------------------------------
-- The app inserts and reads history rows; it cannot change or delete them (no grant, and the trigger above).
GRANT SELECT, INSERT ON "pqrs_event" TO "gestiaph_app";--> statement-breakpoint
-- Column-level UPDATE only: the case row changes through these columns, never through the key or the snapshots.
GRANT UPDATE ("status", "assignee_user_id", "answer_text", "answered_at", "answered_by_user_id", "escalation_target", "escalated_at", "escalated_by_user_id") ON "pqrs" TO "gestiaph_app";
