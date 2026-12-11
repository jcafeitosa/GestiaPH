-- M53 anti-fraude, core slice (docs/specs/modulos/M53-anti-fraude.md §5.1, §6; RN-16, RN-17, RN-28, RN-29, D-19, D-20).
-- PLACEHOLDER NUMBER: 0200 is assigned by hand so the slice can be reviewed. The real number comes from the CTO queue;
-- renumber this file, its journal idx (200) and its tag together. The journal `when` (1798009999000) is a placeholder too.
--
-- Three tables, all tenant-scoped by coproperty_id with FORCE row level security (ADR-001, G-TENANT):
--   fraud_assessment   one row per act evaluated before it takes effect; immutable (append-only trigger).
--   fraud_hold         one row per held act; status open -> released | rejected, final once it leaves open.
--   fraud_audit_event  append-only trail of assessments, holds and council links (RN-16, RN-17).
--
-- Fail-closed is also a database rule: an act can be finally "allow" only when the rules allowed it and the AI answered
-- "ok" (see fraud_assessment_fail_closed_check). The AI never writes a release; releases are updates on fraud_hold that
-- the application makes only after a council approval is consumed.

CREATE TABLE "fraud_assessment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"act_type" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"payee_id" uuid,
	"amount_cop" bigint,
	"actor_user_id" text NOT NULL,
	"rule_outcome" text NOT NULL,
	"rules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ai_status" text NOT NULL,
	"ai_outcome" jsonb,
	"ai_reason" text,
	"final_decision" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_assessment_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "fraud_assessment_idempotency_unique" UNIQUE("coproperty_id","idempotency_key"),
	CONSTRAINT "fraud_assessment_country_check" CHECK ("fraud_assessment"."country_code" ~ '^[A-Z]{2}$'),
	CONSTRAINT "fraud_assessment_act_type_check" CHECK ("fraud_assessment"."act_type" in ('vendor.bank_changed','payment.outgoing','payment.reversal','membership.role_changed','membership.invitation_create','billing.charge_waived','fund.movement')),
	CONSTRAINT "fraud_assessment_subject_type_check" CHECK ("fraud_assessment"."subject_type" in ('vendor','payment_intent','membership','billing_charge','fund_movement')),
	CONSTRAINT "fraud_assessment_amount_check" CHECK ("fraud_assessment"."amount_cop" is null or "fraud_assessment"."amount_cop" >= 0),
	CONSTRAINT "fraud_assessment_rule_outcome_check" CHECK ("fraud_assessment"."rule_outcome" in ('hold','allow')),
	CONSTRAINT "fraud_assessment_final_decision_check" CHECK ("fraud_assessment"."final_decision" in ('hold','allow')),
	CONSTRAINT "fraud_assessment_ai_status_check" CHECK ("fraud_assessment"."ai_status" in ('ok','ai_unavailable','timeout','invalid_output','ai_quota_exceeded')),
	CONSTRAINT "fraud_assessment_fail_closed_check" CHECK ("fraud_assessment"."final_decision" = 'hold' OR ("fraud_assessment"."rule_outcome" = 'allow' AND "fraud_assessment"."ai_status" = 'ok')),
	CONSTRAINT "fraud_assessment_request_hash_check" CHECK ("fraud_assessment"."request_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_assessment" ADD CONSTRAINT "fraud_assessment_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fraud_assessment_velocity_idx" ON "fraud_assessment" USING btree ("coproperty_id","actor_user_id","act_type","created_at");--> statement-breakpoint
CREATE INDEX "fraud_assessment_payee_idx" ON "fraud_assessment" USING btree ("coproperty_id","act_type","payee_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_assessment_budget_idx" ON "fraud_assessment" USING btree ("coproperty_id","created_at");--> statement-breakpoint
CREATE TABLE "fraud_hold" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"assessment_id" uuid NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"council_subject_type" text DEFAULT 'fraud_hold' NOT NULL,
	"council_approval_id" text,
	"decided_by_user_id" text,
	"decided_at" timestamp with time zone,
	"decision_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_hold_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "fraud_hold_assessment_unique" UNIQUE("assessment_id"),
	CONSTRAINT "fraud_hold_status_check" CHECK ("fraud_hold"."status" in ('open','released','rejected')),
	CONSTRAINT "fraud_hold_council_subject_check" CHECK ("fraud_hold"."council_subject_type" = 'fraud_hold'),
	CONSTRAINT "fraud_hold_decided_check" CHECK (("fraud_hold"."status" = 'open') = ("fraud_hold"."decided_at" is null)),
	CONSTRAINT "fraud_hold_released_check" CHECK ("fraud_hold"."status" <> 'released' OR "fraud_hold"."council_approval_id" is not null),
	CONSTRAINT "fraud_hold_rejected_check" CHECK ("fraud_hold"."status" <> 'rejected' OR "fraud_hold"."decision_reason" is not null)
);
--> statement-breakpoint
ALTER TABLE "fraud_hold" ADD CONSTRAINT "fraud_hold_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_hold" ADD CONSTRAINT "fraud_hold_assessment_fk" FOREIGN KEY ("assessment_id","coproperty_id") REFERENCES "public"."fraud_assessment"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- One council approval backs at most one hold (single consumption of the M36 approval, per coproperty).
CREATE UNIQUE INDEX "fraud_hold_council_approval_unique" ON "fraud_hold" USING btree ("coproperty_id","council_approval_id") WHERE "fraud_hold"."council_approval_id" is not null;--> statement-breakpoint
CREATE INDEX "fraud_hold_status_idx" ON "fraud_hold" USING btree ("coproperty_id","status","created_at");--> statement-breakpoint
CREATE TABLE "fraud_audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"assessment_id" uuid,
	"hold_id" uuid,
	"event_type" text NOT NULL,
	"actor_user_id" text,
	"payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_audit_event_type_check" CHECK ("fraud_audit_event"."event_type" in ('assessment.recorded','hold.applied','council.requested','council.unavailable','hold.released','hold.rejected')),
	CONSTRAINT "fraud_audit_event_country_check" CHECK ("fraud_audit_event"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_assessment_fk" FOREIGN KEY ("assessment_id","coproperty_id") REFERENCES "public"."fraud_assessment"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_hold_fk" FOREIGN KEY ("hold_id","coproperty_id") REFERENCES "public"."fraud_hold"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fraud_audit_event_coproperty_idx" ON "fraud_audit_event" USING btree ("coproperty_id","created_at");--> statement-breakpoint
-- Row level security: same predicate for read and write, FORCE for the owner too (ADR-001, migration 0020).
ALTER TABLE "fraud_assessment" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fraud_assessment" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "fraud_assessment_tenant_isolation" ON "fraud_assessment" AS PERMISSIVE FOR ALL TO public USING ("fraud_assessment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_assessment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "fraud_hold" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fraud_hold" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "fraud_hold_tenant_isolation" ON "fraud_hold" AS PERMISSIVE FOR ALL TO public USING ("fraud_hold"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_hold"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "fraud_audit_event_tenant_isolation" ON "fraud_audit_event" AS PERMISSIVE FOR ALL TO public USING ("fraud_audit_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_audit_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only: assessments and audit events are never updated or deleted (RN-17). Holds are final once they leave open.
CREATE OR REPLACE FUNCTION "fraud_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only (M53 RN-17)', TG_TABLE_NAME;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "fraud_assessment_no_update" BEFORE UPDATE OR DELETE ON "fraud_assessment"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
CREATE TRIGGER "fraud_assessment_no_truncate" BEFORE TRUNCATE ON "fraud_assessment"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
CREATE TRIGGER "fraud_audit_event_no_update" BEFORE UPDATE OR DELETE ON "fraud_audit_event"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
CREATE TRIGGER "fraud_audit_event_no_truncate" BEFORE TRUNCATE ON "fraud_audit_event"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "fraud_hold_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fraud_hold is never deleted (M53)';
  END IF;
  IF OLD.status <> 'open' THEN
    RAISE EXCEPTION 'fraud_hold % is final (status %) (M53)', OLD.id, OLD.status;
  END IF;
  IF NEW.id <> OLD.id OR NEW.coproperty_id <> OLD.coproperty_id OR NEW.assessment_id <> OLD.assessment_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'fraud_hold identity is immutable (M53)';
  END IF;
  IF OLD.council_approval_id IS NOT NULL AND NEW.council_approval_id IS DISTINCT FROM OLD.council_approval_id THEN
    RAISE EXCEPTION 'fraud_hold council approval is set once (M53)';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "fraud_hold_guard" BEFORE UPDATE OR DELETE ON "fraud_hold"
  FOR EACH ROW EXECUTE FUNCTION "fraud_hold_guard"();--> statement-breakpoint
-- Grants: the runtime role reads and inserts; it never deletes. fraud_hold changes only through the decision columns.
GRANT SELECT, INSERT ON "fraud_assessment" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_hold" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "council_approval_id", "decided_by_user_id", "decided_at", "decision_reason") ON "fraud_hold" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_audit_event" TO gestiaph_app;
