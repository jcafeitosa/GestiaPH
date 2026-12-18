CREATE TABLE "insurance_approval_use" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"approval_id" text NOT NULL,
	"purpose" text NOT NULL,
	"policy_id" uuid NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_approval_use_unique" UNIQUE("coproperty_id","approval_id"),
	CONSTRAINT "insurance_approval_use_purpose_check" CHECK ("insurance_approval_use"."purpose" in ('renewal', 'cancellation'))
);
--> statement-breakpoint
ALTER TABLE "insurance_approval_use" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_claim_document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"claim_id" uuid NOT NULL,
	"document_asset_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_claim_document_unique" UNIQUE("claim_id","document_asset_id"),
	CONSTRAINT "insurance_claim_document_kind_check" CHECK ("insurance_claim_document"."kind" in ('reclamacion', 'peritaje', 'pago'))
);
--> statement-breakpoint
ALTER TABLE "insurance_claim_document" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_claim_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"claim_id" uuid NOT NULL,
	"amount_minor" bigint NOT NULL,
	"cumulative_minor" bigint NOT NULL,
	"created_by" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_claim_payment_amount_check" CHECK ("insurance_claim_payment"."amount_minor" > 0),
	CONSTRAINT "insurance_claim_payment_cumulative_check" CHECK ("insurance_claim_payment"."cumulative_minor" >= "insurance_claim_payment"."amount_minor")
);
--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_claim" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"policy_id" uuid NOT NULL,
	"incident_id" text,
	"asset_id" uuid,
	"insurer_claim_number" text,
	"occurred_on" date NOT NULL,
	"description" text NOT NULL,
	"insurer_status" text DEFAULT 'reported' NOT NULL,
	"amount_claimed_minor" bigint NOT NULL,
	"amount_paid_minor" bigint,
	"payee_kind" text,
	"payee_ref" text,
	"created_by" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_claim_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "insurance_claim_amount_check" CHECK ("insurance_claim"."amount_claimed_minor" > 0),
	CONSTRAINT "insurance_claim_paid_check" CHECK ("insurance_claim"."amount_paid_minor" is null or ("insurance_claim"."amount_paid_minor" >= 0 and "insurance_claim"."amount_paid_minor" <= "insurance_claim"."amount_claimed_minor")),
	CONSTRAINT "insurance_claim_status_check" CHECK ("insurance_claim"."insurer_status" in ('reported','under_review','approved','partially_paid','paid','rejected','closed')),
	CONSTRAINT "insurance_claim_paid_status_check" CHECK ("insurance_claim"."insurer_status" <> 'paid' or ("insurance_claim"."amount_paid_minor" is not null and "insurance_claim"."amount_paid_minor" = "insurance_claim"."amount_claimed_minor")),
	CONSTRAINT "insurance_claim_payee_kind_check" CHECK ("insurance_claim"."payee_kind" is null or "insurance_claim"."payee_kind" in ('copropiedad', 'proveedor', 'tercero')),
	CONSTRAINT "insurance_claim_payee_before_payment_check" CHECK ("insurance_claim"."amount_paid_minor" is null or "insurance_claim"."payee_kind" is not null),
	CONSTRAINT "insurance_claim_payee_ref_check" CHECK ("insurance_claim"."payee_ref" is null or char_length("insurance_claim"."payee_ref") between 1 and 64),
	CONSTRAINT "insurance_claim_description_check" CHECK (char_length(btrim("insurance_claim"."description")) between 1 and 2000),
	CONSTRAINT "insurance_claim_number_check" CHECK ("insurance_claim"."insurer_claim_number" is null or char_length("insurance_claim"."insurer_claim_number") between 1 and 60)
);
--> statement-breakpoint
ALTER TABLE "insurance_claim" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_policy" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"insurer_name" text NOT NULL,
	"policy_number" text NOT NULL,
	"policy_kind" text NOT NULL,
	"coverage_summary" text,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"premium_minor" bigint NOT NULL,
	"deductible_minor" bigint NOT NULL,
	"currency_code" char(3) NOT NULL,
	"status" text DEFAULT 'vigente' NOT NULL,
	"renewed_from_policy_id" uuid,
	"cancelled_on" date,
	"expiry_notified_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" char(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_policy_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "insurance_policy_dates_check" CHECK ("insurance_policy"."end_date" >= "insurance_policy"."start_date"),
	CONSTRAINT "insurance_policy_premium_check" CHECK ("insurance_policy"."premium_minor" >= 0),
	CONSTRAINT "insurance_policy_deductible_check" CHECK ("insurance_policy"."deductible_minor" >= 0),
	CONSTRAINT "insurance_policy_status_check" CHECK ("insurance_policy"."status" in ('vigente', 'renovada', 'cancelada')),
	CONSTRAINT "insurance_policy_cancelled_check" CHECK (("insurance_policy"."status" = 'cancelada') = ("insurance_policy"."cancelled_on" is not null)),
	CONSTRAINT "insurance_policy_insurer_check" CHECK (char_length(btrim("insurance_policy"."insurer_name")) between 1 and 200),
	CONSTRAINT "insurance_policy_number_check" CHECK (char_length(btrim("insurance_policy"."policy_number")) between 1 and 60),
	CONSTRAINT "insurance_policy_kind_check" CHECK (char_length("insurance_policy"."policy_kind") between 1 and 40),
	CONSTRAINT "insurance_policy_currency_check" CHECK ("insurance_policy"."currency_code" ~ '^[A-Z]{3}$'),
	CONSTRAINT "insurance_policy_country_check" CHECK ("insurance_policy"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "insurance_policy" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_policy_alert" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"policy_id" uuid NOT NULL,
	"threshold_days" smallint NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_policy_alert_unique" UNIQUE("policy_id","threshold_days"),
	CONSTRAINT "insurance_policy_alert_threshold_check" CHECK ("insurance_policy_alert"."threshold_days" in (30, 60, 90))
);
--> statement-breakpoint
ALTER TABLE "insurance_policy_alert" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_policy_asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"policy_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_policy_asset_unique" UNIQUE("policy_id","asset_id")
);
--> statement-breakpoint
ALTER TABLE "insurance_policy_asset" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insurance_risk_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"area" text NOT NULL,
	"risk_description" text NOT NULL,
	"probability" smallint NOT NULL,
	"impact" smallint NOT NULL,
	"score" smallint NOT NULL,
	"mitigation_plan" text NOT NULL,
	"review_due_on" date NOT NULL,
	"review_notified_for" date,
	"owner_user_id" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insurance_risk_item_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "insurance_risk_probability_check" CHECK ("insurance_risk_item"."probability" between 1 and 5),
	CONSTRAINT "insurance_risk_impact_check" CHECK ("insurance_risk_item"."impact" between 1 and 5),
	CONSTRAINT "insurance_risk_score_check" CHECK ("insurance_risk_item"."score" = "insurance_risk_item"."probability" * "insurance_risk_item"."impact"),
	CONSTRAINT "insurance_risk_area_check" CHECK (char_length(btrim("insurance_risk_item"."area")) between 1 and 60),
	CONSTRAINT "insurance_risk_description_check" CHECK (char_length(btrim("insurance_risk_item"."risk_description")) between 1 and 500),
	CONSTRAINT "insurance_risk_mitigation_check" CHECK (char_length(btrim("insurance_risk_item"."mitigation_plan")) between 1 and 1000),
	CONSTRAINT "insurance_risk_owner_check" CHECK (char_length("insurance_risk_item"."owner_user_id") between 1 and 64)
);
--> statement-breakpoint
ALTER TABLE "insurance_risk_item" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_approval_use" ADD CONSTRAINT "insurance_approval_use_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_approval_use" ADD CONSTRAINT "insurance_approval_use_policy_fk" FOREIGN KEY ("policy_id","coproperty_id") REFERENCES "public"."insurance_policy"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim_document" ADD CONSTRAINT "insurance_claim_document_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim_document" ADD CONSTRAINT "insurance_claim_document_claim_fk" FOREIGN KEY ("claim_id","coproperty_id") REFERENCES "public"."insurance_claim"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim_document" ADD CONSTRAINT "insurance_claim_document_asset_fk" FOREIGN KEY ("document_asset_id","coproperty_id") REFERENCES "public"."document_asset"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" ADD CONSTRAINT "insurance_claim_payment_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" ADD CONSTRAINT "insurance_claim_payment_claim_fk" FOREIGN KEY ("claim_id","coproperty_id") REFERENCES "public"."insurance_claim"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_policy_fk" FOREIGN KEY ("policy_id","coproperty_id") REFERENCES "public"."insurance_policy"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_incident_fk" FOREIGN KEY ("coproperty_id","incident_id") REFERENCES "public"."security_incident"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy" ADD CONSTRAINT "insurance_policy_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy" ADD CONSTRAINT "insurance_policy_renewed_from_fk" FOREIGN KEY ("renewed_from_policy_id","coproperty_id") REFERENCES "public"."insurance_policy"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy_alert" ADD CONSTRAINT "insurance_policy_alert_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy_alert" ADD CONSTRAINT "insurance_policy_alert_policy_fk" FOREIGN KEY ("policy_id","coproperty_id") REFERENCES "public"."insurance_policy"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy_asset" ADD CONSTRAINT "insurance_policy_asset_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_policy_asset" ADD CONSTRAINT "insurance_policy_asset_policy_fk" FOREIGN KEY ("policy_id","coproperty_id") REFERENCES "public"."insurance_policy"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insurance_risk_item" ADD CONSTRAINT "insurance_risk_item_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_claim_payment_idempotency_unique" ON "insurance_claim_payment" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "insurance_claim_policy_idx" ON "insurance_claim" USING btree ("coproperty_id","policy_id","occurred_on","id");--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_claim_idempotency_unique" ON "insurance_claim" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "insurance_policy_end_idx" ON "insurance_policy" USING btree ("coproperty_id","end_date","id");--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_policy_idempotency_unique" ON "insurance_policy" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
CREATE INDEX "insurance_policy_asset_asset_idx" ON "insurance_policy_asset" USING btree ("coproperty_id","asset_id");--> statement-breakpoint
CREATE INDEX "insurance_risk_item_review_idx" ON "insurance_risk_item" USING btree ("coproperty_id","review_due_on","id");--> statement-breakpoint
CREATE POLICY "insurance_approval_use_tenant_isolation" ON "insurance_approval_use" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_claim_document_tenant_isolation" ON "insurance_claim_document" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_claim_document"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_claim_document"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_claim_payment_tenant_isolation" ON "insurance_claim_payment" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_claim_payment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_claim_payment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_claim_tenant_isolation" ON "insurance_claim" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_claim"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_claim"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_policy_tenant_isolation" ON "insurance_policy" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_policy"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_policy_alert_tenant_isolation" ON "insurance_policy_alert" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_policy_alert"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_policy_alert"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_policy_asset_tenant_isolation" ON "insurance_policy_asset" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_policy_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_policy_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "insurance_risk_item_tenant_isolation" ON "insurance_risk_item" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("insurance_risk_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("insurance_risk_item"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- M26 (docs/specs/modulos/M26-seguros.md §5, §6): G-TENANT FORCE on every tenant table, grants without DELETE for the app
-- role (RN-3 style: nothing is erased here; a policy that is wrong is cancelled or renewed, never deleted), and an
-- append-only payment ledger.
ALTER TABLE "insurance_policy" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_policy_asset" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_policy_alert" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_claim" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_claim_document" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_risk_item" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "insurance_approval_use" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("status", "cancelled_on", "expiry_notified_at", "updated_at") ON "insurance_policy" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "insurance_policy_asset" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "insurance_policy_alert" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("insurer_status", "insurer_claim_number", "amount_paid_minor", "payee_kind", "payee_ref", "updated_at") ON "insurance_claim" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "insurance_claim_document" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "insurance_claim_payment" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("area", "risk_description", "probability", "impact", "score", "mitigation_plan", "review_due_on", "review_notified_for", "owner_user_id", "updated_at") ON "insurance_risk_item" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "insurance_approval_use" TO gestiaph_app;--> statement-breakpoint
-- RN-8 ledger: a payment row is never changed or removed, for any role (same trigger pattern as document_access_log).
CREATE OR REPLACE FUNCTION "insurance_claim_payment_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'insurance_claim_payment is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "insurance_claim_payment_no_update" BEFORE UPDATE OR DELETE ON "insurance_claim_payment"
  FOR EACH ROW EXECUTE FUNCTION "insurance_claim_payment_append_only"();--> statement-breakpoint
-- Country package for CO (M26 §8). `insurance.package` is the presence marker the application checks before it accepts a
-- policy for a country (422 JURISDICTION_RULE_MISSING, no default country). Coverage requirements and commission rules are
-- not invented: requiredPolicyKinds stays null and the commission is blocked by D-2. minorUnitExponent 2: every *_minor
-- column stores COP x 100 (centavos), a project decision (M26 §16).
-- [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
INSERT INTO "jurisdiction_rule" ("country_code", "rule_key", "rule_value", "source_ref", "valid_from") VALUES
  ('CO', 'insurance.package', '{"package":"CO","locale":"es-CO","timeZone":"America/Bogota","currency":"COP","minorUnitExponent":2,"policyKinds":["todo_riesgo","responsabilidad_civil","ascensor","directores_administradores","otros"],"requiredPolicyKinds":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'docs/specs/modulos/M26-seguros.md §8, §11 (Q-2 exigencias de seguro, Q-5 corretaje): PENDENTE-ASESOR', '2026-12-10')
ON CONFLICT DO NOTHING;
