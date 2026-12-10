-- M2 T-6 / T-7 (docs/specs/modulos/M2-acceso-roles.md, US-4, RN-8).
-- [PENDENTE-ASESOR] Q-3: retention of access_audit_log and membership_invitation is not defined.
-- Rows are kept until the legal retention rule is set per country_code. No purge job exists.

CREATE TABLE "membership_invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"management_company_id" uuid NOT NULL,
	"email" text NOT NULL,
	"roles" text[] NOT NULL,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_by" text,
	"accepted_at" timestamp with time zone,
	CONSTRAINT "membership_invitation_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "membership_invitation_email_check" CHECK ("membership_invitation"."email" = lower(btrim("membership_invitation"."email")) AND "membership_invitation"."email" LIKE '%@%'),
	CONSTRAINT "membership_invitation_roles_check" CHECK (cardinality("membership_invitation"."roles") >= 1 AND "membership_invitation"."roles" <@ ARRAY['director','admin_ph','accountant','presidente_consejo','consejero','tesorero_consejo','secretario_consejo','revisor_fiscal','porteria','staff','residente','copropietario']::text[]),
	CONSTRAINT "membership_invitation_status_check" CHECK ("membership_invitation"."status" in ('pending','accepted','expired')),
	CONSTRAINT "membership_invitation_accepted_check" CHECK (("membership_invitation"."status" = 'accepted') = ("membership_invitation"."accepted_by" IS NOT NULL AND "membership_invitation"."accepted_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "membership_invitation" ADD CONSTRAINT "membership_invitation_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership_invitation" ADD CONSTRAINT "membership_invitation_management_company_id_fk" FOREIGN KEY ("management_company_id") REFERENCES "public"."management_companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "membership_invitation_pending_email_uidx" ON "membership_invitation" ("coproperty_id","email") WHERE "membership_invitation"."status" = 'pending';--> statement-breakpoint
ALTER TABLE "membership_invitation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "membership_invitation_tenant_isolation" ON "membership_invitation" AS PERMISSIVE FOR ALL TO public USING ("membership_invitation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("membership_invitation"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "membership_invitation" TO gestiaph_app;--> statement-breakpoint
-- Only the columns the app changes: a pending invitation's roles, e-mail and token hash are immutable from the app.
GRANT UPDATE ("status", "accepted_by", "accepted_at") ON "membership_invitation" TO gestiaph_app;--> statement-breakpoint

-- Token lookup before a tenant context exists (accept flow). Runs as the table owner, so RLS does not apply.
-- Returns at most one row: token_hash is unique. The caller must still check status, expiry and e-mail.
CREATE OR REPLACE FUNCTION "membership_invitation_by_token"(p_token_hash text)
RETURNS SETOF "membership_invitation"
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT * FROM membership_invitation WHERE token_hash = p_token_hash;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "membership_invitation_by_token"(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "membership_invitation_by_token"(text) TO gestiaph_app;--> statement-breakpoint

-- Append-only audit of coproperty switches and invitation events. user_id and ip_address are PII.
-- No foreign key on user_id: the trail must survive account deletion (retention pending, Q-3).
CREATE TABLE "access_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"action" text NOT NULL,
	"country_code" char(2) NOT NULL,
	"ip_address" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "access_audit_log_action_check" CHECK ("access_audit_log"."action" in ('coproperty.switch','invitation.create','invitation.accept'))
);
--> statement-breakpoint
ALTER TABLE "access_audit_log" ADD CONSTRAINT "access_audit_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_audit_log_coproperty_occurred_idx" ON "access_audit_log" ("coproperty_id","occurred_at");--> statement-breakpoint
ALTER TABLE "access_audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "access_audit_log_tenant_isolation" ON "access_audit_log" AS PERMISSIVE FOR ALL TO public USING ("access_audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("access_audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "access_audit_log" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "access_audit_log_immutable"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'access_audit_log is append-only';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "access_audit_log_no_update_delete"
BEFORE UPDATE OR DELETE ON "access_audit_log"
FOR EACH ROW EXECUTE FUNCTION "access_audit_log_immutable"();
