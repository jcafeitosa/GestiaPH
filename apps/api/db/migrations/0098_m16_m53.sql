CREATE TABLE "document_access_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"version_id" uuid,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_access_log_action_check" CHECK ("document_access_log"."action" in ('view','download'))
);
--> statement-breakpoint
ALTER TABLE "document_access_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_approval_use" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text NOT NULL,
	"asset_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"used_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_approval_use_unique" UNIQUE("coproperty_id","approval_id")
);
--> statement-breakpoint
ALTER TABLE "document_approval_use" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_asset" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"folder_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"current_version_id" uuid,
	"approval_id" text,
	"deleted_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"idempotency_key" text,
	"request_hash" char(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_asset_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "document_asset_status_check" CHECK ("document_asset"."status" in ('draft','in_review','approved','published','superseded','archived')),
	CONSTRAINT "document_asset_title_check" CHECK (char_length("document_asset"."title") between 1 and 200)
);
--> statement-breakpoint
ALTER TABLE "document_asset" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_download_grant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_download_grant" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_folder" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"category" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_folder_unique" UNIQUE("coproperty_id","category","name"),
	CONSTRAINT "document_folder_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "document_folder_category_check" CHECK ("document_folder"."category" in ('GOV','REG','LEG','FIN','PRV','INS','SST')),
	CONSTRAINT "document_folder_name_check" CHECK (char_length("document_folder"."name") between 1 and 120)
);
--> statement-breakpoint
ALTER TABLE "document_folder" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_publication" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"published_by" text NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"audience" text DEFAULT 'residents' NOT NULL,
	"retired_at" timestamp with time zone,
	CONSTRAINT "document_publication_audience_check" CHECK ("document_publication"."audience" in ('residents'))
);
--> statement-breakpoint
ALTER TABLE "document_publication" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_signature_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"version_id" uuid NOT NULL,
	"m36_envelope_id" text NOT NULL,
	"mirrored_status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_signature_request_envelope_unique" UNIQUE("coproperty_id","m36_envelope_id"),
	CONSTRAINT "document_signature_request_status_check" CHECK ("document_signature_request"."mirrored_status" in ('pending','completed','declined','expired'))
);
--> statement-breakpoint
ALTER TABLE "document_signature_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "document_version" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"asset_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"storage_ref" text NOT NULL,
	"sha256" char(64) NOT NULL,
	"size_bytes" bigint NOT NULL,
	"mime_type" text NOT NULL,
	"file_name" text,
	"created_by" text NOT NULL,
	"idempotency_key" text,
	"request_hash" char(64),
	"superseded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "document_version_asset_no_unique" UNIQUE("asset_id","version_no"),
	CONSTRAINT "document_version_id_coproperty_unique" UNIQUE("id","coproperty_id"),
	CONSTRAINT "document_version_no_check" CHECK ("document_version"."version_no" >= 1),
	CONSTRAINT "document_version_sha_check" CHECK ("document_version"."sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "document_version_size_check" CHECK ("document_version"."size_bytes" > 0),
	CONSTRAINT "document_version_storage_ref_check" CHECK ("document_version"."storage_ref" ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}$')
);
--> statement-breakpoint
ALTER TABLE "document_version" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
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
	"rules" jsonb NOT NULL,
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
	CONSTRAINT "fraud_assessment_fail_closed_check" CHECK ("fraud_assessment"."final_decision" = 'hold' or ("fraud_assessment"."rule_outcome" = 'allow' and "fraud_assessment"."ai_status" = 'ok')),
	CONSTRAINT "fraud_assessment_request_hash_check" CHECK ("fraud_assessment"."request_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_assessment" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fraud_audit_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"assessment_id" uuid,
	"hold_id" uuid,
	"event_type" text NOT NULL,
	"actor_user_id" text,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_audit_event_type_check" CHECK ("fraud_audit_event"."event_type" in ('assessment.recorded','hold.applied','council.requested','council.unavailable','hold.released','hold.rejected')),
	CONSTRAINT "fraud_audit_event_country_check" CHECK ("fraud_audit_event"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "fraud_council_consumption" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"council_approval_id" text NOT NULL,
	"hold_id" uuid NOT NULL,
	"consumed_by_user_id" text NOT NULL,
	"consumed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fraud_council_consumption_approval_unique" UNIQUE("coproperty_id","council_approval_id"),
	CONSTRAINT "fraud_council_consumption_hold_unique" UNIQUE("hold_id"),
	CONSTRAINT "fraud_council_consumption_country_check" CHECK ("fraud_council_consumption"."country_code" ~ '^[A-Z]{2}$')
);
--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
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
	CONSTRAINT "fraud_hold_released_check" CHECK ("fraud_hold"."status" <> 'released' or "fraud_hold"."council_approval_id" is not null),
	CONSTRAINT "fraud_hold_rejected_check" CHECK ("fraud_hold"."status" <> 'rejected' or "fraud_hold"."decision_reason" is not null)
);
--> statement-breakpoint
ALTER TABLE "fraud_hold" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_access_log" ADD CONSTRAINT "document_access_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_access_log" ADD CONSTRAINT "document_access_log_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."document_asset"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_approval_use" ADD CONSTRAINT "document_approval_use_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_approval_use" ADD CONSTRAINT "document_approval_use_version_fk" FOREIGN KEY ("version_id","coproperty_id") REFERENCES "public"."document_version"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_asset" ADD CONSTRAINT "document_asset_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_asset" ADD CONSTRAINT "document_asset_folder_fk" FOREIGN KEY ("folder_id","coproperty_id") REFERENCES "public"."document_folder"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_download_grant" ADD CONSTRAINT "document_download_grant_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_download_grant" ADD CONSTRAINT "document_download_grant_version_fk" FOREIGN KEY ("version_id","coproperty_id") REFERENCES "public"."document_version"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_folder" ADD CONSTRAINT "document_folder_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_publication" ADD CONSTRAINT "document_publication_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_publication" ADD CONSTRAINT "document_publication_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."document_asset"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_publication" ADD CONSTRAINT "document_publication_version_fk" FOREIGN KEY ("version_id","coproperty_id") REFERENCES "public"."document_version"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_signature_request" ADD CONSTRAINT "document_signature_request_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_signature_request" ADD CONSTRAINT "document_signature_request_version_fk" FOREIGN KEY ("version_id","coproperty_id") REFERENCES "public"."document_version"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_version" ADD CONSTRAINT "document_version_asset_fk" FOREIGN KEY ("asset_id","coproperty_id") REFERENCES "public"."document_asset"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_assessment" ADD CONSTRAINT "fraud_assessment_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_assessment_fk" FOREIGN KEY ("assessment_id","coproperty_id") REFERENCES "public"."fraud_assessment"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_audit_event" ADD CONSTRAINT "fraud_audit_event_hold_fk" FOREIGN KEY ("hold_id","coproperty_id") REFERENCES "public"."fraud_hold"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ADD CONSTRAINT "fraud_council_consumption_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_council_consumption" ADD CONSTRAINT "fraud_council_consumption_hold_fk" FOREIGN KEY ("hold_id","coproperty_id") REFERENCES "public"."fraud_hold"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_hold" ADD CONSTRAINT "fraud_hold_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fraud_hold" ADD CONSTRAINT "fraud_hold_assessment_fk" FOREIGN KEY ("assessment_id","coproperty_id") REFERENCES "public"."fraud_assessment"("id","coproperty_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_access_log_asset_idx" ON "document_access_log" USING btree ("coproperty_id","asset_id","created_at");--> statement-breakpoint
CREATE INDEX "document_asset_status_idx" ON "document_asset" USING btree ("coproperty_id","status");--> statement-breakpoint
CREATE INDEX "document_asset_folder_idx" ON "document_asset" USING btree ("coproperty_id","folder_id");--> statement-breakpoint
CREATE UNIQUE INDEX "document_asset_idempotency_unique" ON "document_asset" USING btree ("coproperty_id","idempotency_key") WHERE "document_asset"."idempotency_key" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "document_asset_approval_unique" ON "document_asset" USING btree ("coproperty_id","approval_id") WHERE "document_asset"."approval_id" is not null;--> statement-breakpoint
CREATE INDEX "document_download_grant_expiry_idx" ON "document_download_grant" USING btree ("coproperty_id","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "document_publication_active_unique" ON "document_publication" USING btree ("version_id") WHERE "document_publication"."retired_at" is null;--> statement-breakpoint
CREATE INDEX "document_publication_asset_idx" ON "document_publication" USING btree ("coproperty_id","asset_id");--> statement-breakpoint
CREATE INDEX "document_version_sha_idx" ON "document_version" USING btree ("coproperty_id","sha256");--> statement-breakpoint
CREATE UNIQUE INDEX "document_version_idempotency_unique" ON "document_version" USING btree ("coproperty_id","idempotency_key") WHERE "document_version"."idempotency_key" is not null;--> statement-breakpoint
CREATE INDEX "fraud_assessment_velocity_idx" ON "fraud_assessment" USING btree ("coproperty_id","actor_user_id","act_type","created_at");--> statement-breakpoint
CREATE INDEX "fraud_assessment_payee_idx" ON "fraud_assessment" USING btree ("coproperty_id","act_type","payee_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_assessment_budget_idx" ON "fraud_assessment" USING btree ("coproperty_id","created_at");--> statement-breakpoint
CREATE INDEX "fraud_audit_event_coproperty_idx" ON "fraud_audit_event" USING btree ("coproperty_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "fraud_hold_council_approval_unique" ON "fraud_hold" USING btree ("coproperty_id","council_approval_id") WHERE "fraud_hold"."council_approval_id" is not null;--> statement-breakpoint
CREATE INDEX "fraud_hold_status_idx" ON "fraud_hold" USING btree ("coproperty_id","status","created_at");--> statement-breakpoint
CREATE POLICY "document_access_log_tenant_isolation" ON "document_access_log" AS PERMISSIVE FOR ALL TO public USING ("document_access_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_access_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_approval_use_tenant_isolation" ON "document_approval_use" AS PERMISSIVE FOR ALL TO public USING ("document_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_asset_tenant_isolation" ON "document_asset" AS PERMISSIVE FOR ALL TO public USING ("document_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_download_grant_tenant_isolation" ON "document_download_grant" AS PERMISSIVE FOR ALL TO public USING ("document_download_grant"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_download_grant"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_folder_tenant_isolation" ON "document_folder" AS PERMISSIVE FOR ALL TO public USING ("document_folder"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_folder"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_publication_tenant_isolation" ON "document_publication" AS PERMISSIVE FOR ALL TO public USING ("document_publication"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_publication"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_signature_request_tenant_isolation" ON "document_signature_request" AS PERMISSIVE FOR ALL TO public USING ("document_signature_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_signature_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_version_tenant_isolation" ON "document_version" AS PERMISSIVE FOR ALL TO public USING ("document_version"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_version"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "fraud_assessment_tenant_isolation" ON "fraud_assessment" AS PERMISSIVE FOR ALL TO public USING ("fraud_assessment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_assessment"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "fraud_audit_event_tenant_isolation" ON "fraud_audit_event" AS PERMISSIVE FOR ALL TO public USING ("fraud_audit_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_audit_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "fraud_council_consumption_tenant_isolation" ON "fraud_council_consumption" AS PERMISSIVE FOR ALL TO public USING ("fraud_council_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_council_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "fraud_hold_tenant_isolation" ON "fraud_hold" AS PERMISSIVE FOR ALL TO public USING ("fraud_hold"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("fraud_hold"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
-- M16 (docs/specs/modulos/M16-documentos-contratos.md): G-TENANT FORCE, grants and append-only access log.
ALTER TABLE "document_folder" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_asset" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_version" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_publication" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_access_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "document_signature_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- No DELETE for the app role anywhere: soft-delete (RN-3) and purge by a reviewed job only (RN-9).
-- Versions are immutable except for superseded_at.
GRANT SELECT, INSERT ON "document_folder" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("status", "current_version_id", "approval_id", "deleted_at", "updated_at") ON "document_asset" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("superseded_at") ON "document_version" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("retired_at") ON "document_publication" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "document_access_log" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "document_signature_request" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "document_access_log_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'document_access_log is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "document_access_log_no_update" BEFORE UPDATE OR DELETE ON "document_access_log"
  FOR EACH ROW EXECUTE FUNCTION "document_access_log_append_only"();--> statement-breakpoint
-- Country package for CO (M16 §8). `document.package` is the presence marker the application checks before it
-- accepts a document for a country (no default, 422 JURISDICTION_RULE_MISSING). Legal values are not invented:
-- retention periods stay null and legal_status PENDENTE-ASESOR until a verified source is cited (M16 RN-9, Q-2, D-5).
-- [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
INSERT INTO "jurisdiction_rule" ("country_code", "rule_key", "rule_value", "source_ref", "valid_from") VALUES
  ('CO', 'document.package', '{"package":"CO","locale":"es-CO","timeZone":"America/Bogota","currency":"COP","signatureValidityBasis":"PENDENTE-ASESOR","legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'docs/specs/modulos/M16-documentos-contratos.md §8; Ley 527/1999 and Ley 675/2001 bases PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.GOV', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.REG', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.LEG', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.FIN', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.PRV', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.INS', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.SST', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 RN-9, Q-2, D-5: PENDENTE-ASESOR', '2026-12-10'),
  ('CO', 'retention.access_log', '{"minimumYears":null,"legalStatus":"PENDENTE-ASESOR"}'::jsonb, 'M16 §5 document_access_log: PENDENTE-ASESOR', '2026-12-10')
ON CONFLICT DO NOTHING;
--> statement-breakpoint
ALTER TABLE "document_approval_use" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT ON "document_approval_use" TO gestiaph_app;
--> statement-breakpoint
ALTER TABLE "document_download_grant" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ("consumed_at") ON "document_download_grant" TO gestiaph_app;
--> statement-breakpoint
-- Row level security: same predicate for read and write, FORCE for the owner too (ADR-001, migration 0020).
--> statement-breakpoint
ALTER TABLE "fraud_assessment" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fraud_hold" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "fraud_audit_event" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
-- Append-only: assessments and audit events are never updated or deleted (RN-17). Holds are final once they leave open.
CREATE OR REPLACE FUNCTION "fraud_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only (M53 RN-17)', TG_TABLE_NAME;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "fraud_assessment_no_update" BEFORE UPDATE OR DELETE ON "fraud_assessment"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
CREATE TRIGGER "fraud_assessment_no_truncate" BEFORE TRUNCATE ON "fraud_assessment"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
CREATE TRIGGER "fraud_audit_event_no_update" BEFORE UPDATE OR DELETE ON "fraud_audit_event"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
CREATE TRIGGER "fraud_audit_event_no_truncate" BEFORE TRUNCATE ON "fraud_audit_event"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "fraud_hold_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'fraud_hold is never deleted (M53)';
  END IF;
  IF OLD.status <> 'open' THEN
    RAISE EXCEPTION 'fraud_hold % is final (status %) (M53)', OLD.id, OLD.status;
  END IF;
  IF NEW.status = 'released' AND NOT EXISTS (
    SELECT 1 FROM fraud_council_consumption c WHERE c.hold_id = NEW.id AND c.coproperty_id = NEW.coproperty_id
  ) THEN
    RAISE EXCEPTION 'fraud_hold % can be released only with its council consumption row (M53)', OLD.id;
  END IF;
  IF NEW.id <> OLD.id OR NEW.coproperty_id <> OLD.coproperty_id OR NEW.assessment_id <> OLD.assessment_id OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'fraud_hold identity is immutable (M53)';
  END IF;
  IF OLD.council_approval_id IS NOT NULL AND NEW.council_approval_id IS DISTINCT FROM OLD.council_approval_id THEN
    RAISE EXCEPTION 'fraud_hold council approval is set once (M53)';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "fraud_hold_guard" BEFORE UPDATE OR DELETE ON "fraud_hold"
  FOR EACH ROW EXECUTE FUNCTION "fraud_hold_guard"();
--> statement-breakpoint
-- Grants: the runtime role reads and inserts; it never deletes. fraud_hold changes only through the decision columns.
GRANT SELECT, INSERT ON "fraud_assessment" TO gestiaph_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_hold" TO gestiaph_app;
--> statement-breakpoint
GRANT UPDATE ("status", "council_approval_id", "decided_by_user_id", "decided_at", "decision_reason") ON "fraud_hold" TO gestiaph_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_audit_event" TO gestiaph_app;
-- M53 council consumption (spec §16 N-8; RN-12; RN-28). One council approval releases at most one held act.
--
-- fraud_council_consumption is the single-consumption record of an M36 approval. Its own unique key on
-- (coproperty_id, council_approval_id) is the guarantee; it does not rely only on fraud_hold_council_approval_unique.
-- The application inserts this row in the same transaction as the hold status change to released, so a failed status
-- update rolls the consumption back too. Append-only: the same trigger function as the other M53 tables (RN-17).

ALTER TABLE "fraud_council_consumption" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE TRIGGER "fraud_council_consumption_no_update" BEFORE UPDATE OR DELETE ON "fraud_council_consumption"
  FOR EACH ROW EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
CREATE TRIGGER "fraud_council_consumption_no_truncate" BEFORE TRUNCATE ON "fraud_council_consumption"
  FOR EACH STATEMENT EXECUTE FUNCTION "fraud_append_only"();
--> statement-breakpoint
GRANT SELECT, INSERT ON "fraud_council_consumption" TO gestiaph_app;
