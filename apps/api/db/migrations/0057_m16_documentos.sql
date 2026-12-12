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
CREATE POLICY "document_access_log_tenant_isolation" ON "document_access_log" AS PERMISSIVE FOR ALL TO public USING ("document_access_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_access_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_approval_use_tenant_isolation" ON "document_approval_use" AS PERMISSIVE FOR ALL TO public USING ("document_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_approval_use"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_asset_tenant_isolation" ON "document_asset" AS PERMISSIVE FOR ALL TO public USING ("document_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_asset"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_download_grant_tenant_isolation" ON "document_download_grant" AS PERMISSIVE FOR ALL TO public USING ("document_download_grant"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_download_grant"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_folder_tenant_isolation" ON "document_folder" AS PERMISSIVE FOR ALL TO public USING ("document_folder"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_folder"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_publication_tenant_isolation" ON "document_publication" AS PERMISSIVE FOR ALL TO public USING ("document_publication"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_publication"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_signature_request_tenant_isolation" ON "document_signature_request" AS PERMISSIVE FOR ALL TO public USING ("document_signature_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_signature_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "document_version_tenant_isolation" ON "document_version" AS PERMISSIVE FOR ALL TO public USING ("document_version"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("document_version"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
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
