-- M36 signature envelope (#540, #541, #542): sign_envelope (lifecycle, order, expiry), sign_signer (ordered
-- signers, OTP hash/TTL/single use, signature evidence hashes) and sign_evidence (sealed package hashes).
-- Every table carries coproperty_id, ENABLE + FORCE RLS, policy <table>_tenant_isolation TO gestiaph_app (rule C)
-- and minimum GRANTs. The OTP code is never stored: otp_hash is its HMAC, and the code is never logged.
CREATE TABLE "sign_envelope" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text,
	"document_id" uuid,
	"document_sha256" char(64) NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"signature_order" text DEFAULT 'sequential' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL,
	"sent_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"declined_at" timestamp with time zone,
	"decline_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_envelope_coproperty_id_unique" UNIQUE("coproperty_id","id"),
	CONSTRAINT "sign_envelope_status_check" CHECK ("sign_envelope"."status" in ('draft','sent','partially_signed','completed','declined','expired','voided')),
	CONSTRAINT "sign_envelope_signature_order_check" CHECK ("sign_envelope"."signature_order" in ('sequential','parallel','hybrid')),
	CONSTRAINT "sign_envelope_document_sha_check" CHECK ("sign_envelope"."document_sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "sign_envelope_expiry_check" CHECK ("sign_envelope"."expires_at" > "sign_envelope"."created_at"),
	CONSTRAINT "sign_envelope_declined_check" CHECK (("sign_envelope"."status" = 'declined') = ("sign_envelope"."declined_at" is not null)),
	CONSTRAINT "sign_envelope_completed_check" CHECK (("sign_envelope"."status" = 'completed') = ("sign_envelope"."completed_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "sign_envelope" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sign_envelope" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sign_evidence" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"envelope_id" uuid NOT NULL,
	"original_pdf_sha256" char(64) NOT NULL,
	"sealed_pdf_sha256" char(64) NOT NULL,
	"sealed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"evidence_object_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_evidence_envelope_unique" UNIQUE("coproperty_id","envelope_id"),
	CONSTRAINT "sign_evidence_original_sha_check" CHECK ("sign_evidence"."original_pdf_sha256" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "sign_evidence_sealed_sha_check" CHECK ("sign_evidence"."sealed_pdf_sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "sign_evidence" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sign_evidence" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sign_signer" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"envelope_id" uuid NOT NULL,
	"person_id" text NOT NULL,
	"order_index" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"otp_hash" char(64),
	"otp_expires_at" timestamp with time zone,
	"otp_used_at" timestamp with time zone,
	"otp_attempts" integer DEFAULT 0 NOT NULL,
	"signed_at" timestamp with time zone,
	"declined_at" timestamp with time zone,
	"ip_hash" char(64),
	"user_agent_hash" char(64),
	"signature_kind" text,
	"signature_ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sign_signer_envelope_person_unique" UNIQUE("coproperty_id","envelope_id","person_id"),
	CONSTRAINT "sign_signer_person_check" CHECK (length(btrim("sign_signer"."person_id")) > 0),
	CONSTRAINT "sign_signer_order_check" CHECK ("sign_signer"."order_index" >= 1),
	CONSTRAINT "sign_signer_status_check" CHECK ("sign_signer"."status" in ('pending','signed','declined')),
	CONSTRAINT "sign_signer_otp_hash_check" CHECK ("sign_signer"."otp_hash" is null or "sign_signer"."otp_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "sign_signer_ip_hash_check" CHECK ("sign_signer"."ip_hash" is null or "sign_signer"."ip_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "sign_signer_ua_hash_check" CHECK ("sign_signer"."user_agent_hash" is null or "sign_signer"."user_agent_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "sign_signer_attempts_check" CHECK ("sign_signer"."otp_attempts" >= 0),
	CONSTRAINT "sign_signer_signature_kind_check" CHECK ("sign_signer"."signature_kind" is null or "sign_signer"."signature_kind" in ('drawn','typed','image')),
	CONSTRAINT "sign_signer_signed_check" CHECK (("sign_signer"."status" = 'signed') = ("sign_signer"."signed_at" is not null)),
	CONSTRAINT "sign_signer_declined_check" CHECK (("sign_signer"."status" = 'declined') = ("sign_signer"."declined_at" is not null)),
	CONSTRAINT "sign_signer_otp_used_check" CHECK ("sign_signer"."otp_used_at" is null or "sign_signer"."otp_hash" is not null)
);
--> statement-breakpoint
ALTER TABLE "sign_signer" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sign_signer" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sign_envelope" ADD CONSTRAINT "sign_envelope_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_envelope" ADD CONSTRAINT "sign_envelope_approval_fk" FOREIGN KEY ("coproperty_id","approval_id") REFERENCES "public"."approval"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_evidence" ADD CONSTRAINT "sign_evidence_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_evidence" ADD CONSTRAINT "sign_evidence_envelope_fk" FOREIGN KEY ("coproperty_id","envelope_id") REFERENCES "public"."sign_envelope"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_signer" ADD CONSTRAINT "sign_signer_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sign_signer" ADD CONSTRAINT "sign_signer_envelope_fk" FOREIGN KEY ("coproperty_id","envelope_id") REFERENCES "public"."sign_envelope"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sign_envelope_status_idx" ON "sign_envelope" USING btree ("coproperty_id","status");--> statement-breakpoint
CREATE INDEX "sign_signer_envelope_order_idx" ON "sign_signer" USING btree ("coproperty_id","envelope_id","order_index");--> statement-breakpoint
CREATE POLICY "sign_envelope_tenant_isolation" ON "sign_envelope" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("sign_envelope"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sign_envelope"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "sign_evidence_tenant_isolation" ON "sign_evidence" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("sign_evidence"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sign_evidence"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "sign_signer_tenant_isolation" ON "sign_signer" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("sign_signer"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("sign_signer"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);

-- Minimum grants of the app role (rule C). sign_evidence is append-only: SELECT and INSERT only, no UPDATE/DELETE.
GRANT SELECT, INSERT, UPDATE ON "sign_envelope" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "sign_signer" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "sign_evidence" TO gestiaph_app;
