CREATE TABLE "bid_openings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"bid_id" uuid NOT NULL,
	"opened_by_role_a" text NOT NULL,
	"opened_by_role_b" text NOT NULL,
	"opened_by_user_id_a" text NOT NULL,
	"opened_by_user_id_b" text NOT NULL,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"document_ref" text NOT NULL,
	CONSTRAINT "bid_openings_bid_unique" UNIQUE("bid_id"),
	CONSTRAINT "bid_openings_amount_check" CHECK ("bid_openings"."amount_minor" >= 0),
	CONSTRAINT "bid_openings_currency_check" CHECK ("bid_openings"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "bid_openings_roles_check" CHECK ("bid_openings"."opened_by_role_a" in ('presidente_consejo', 'secretario_consejo') and "bid_openings"."opened_by_role_b" in ('presidente_consejo', 'secretario_consejo') and "bid_openings"."opened_by_role_a" <> "bid_openings"."opened_by_role_b"),
	CONSTRAINT "bid_openings_users_check" CHECK ("bid_openings"."opened_by_user_id_a" <> "bid_openings"."opened_by_user_id_b")
);
--> statement-breakpoint
ALTER TABLE "bid_openings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "bid_opening_approvals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"bid_id" uuid NOT NULL,
	"opener_user_id" text NOT NULL,
	"opener_role" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "bid_opening_approvals_bid_unique" UNIQUE("bid_id"),
	CONSTRAINT "bid_opening_approvals_role_check" CHECK ("bid_opening_approvals"."opener_role" in ('presidente_consejo', 'secretario_consejo')),
	CONSTRAINT "bid_opening_approvals_expiry_check" CHECK ("bid_opening_approvals"."expires_at" > "bid_opening_approvals"."requested_at")
);
--> statement-breakpoint
ALTER TABLE "bid_opening_approvals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vendor_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text NOT NULL,
	"legal_name" text NOT NULL,
	"tax_id" text,
	"country_code" char(2) NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_accounts_auth_user_id_unique" UNIQUE("auth_user_id")
);
--> statement-breakpoint
ALTER TABLE "vendor_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vendor_bids" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"invitation_id" uuid NOT NULL,
	"vendor_account_id" uuid,
	"sealed_payload_enc" text NOT NULL,
	"key_version" integer NOT NULL,
	"idempotency_key" text NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country_code" char(2) NOT NULL,
	CONSTRAINT "vendor_bids_invitation_unique" UNIQUE("invitation_id"),
	CONSTRAINT "vendor_bids_id_coproperty_uq" UNIQUE("id","coproperty_id"),
	CONSTRAINT "vendor_bids_idempotency_unique" UNIQUE("invitation_id","idempotency_key"),
	CONSTRAINT "vendor_bids_key_version_check" CHECK ("vendor_bids"."key_version" >= 1),
	CONSTRAINT "vendor_bids_sealed_format_check" CHECK ("vendor_bids"."sealed_payload_enc" like 'v1:%')
);
--> statement-breakpoint
ALTER TABLE "vendor_bids" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vendor_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"scope_title" text NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"contact_email" text,
	"created_by" text NOT NULL,
	"country_code" char(2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_invitation_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "vendor_invitation_id_coproperty_uq" UNIQUE("id","coproperty_id")
);
--> statement-breakpoint
ALTER TABLE "vendor_invitations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bid_openings" ADD CONSTRAINT "bid_openings_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_openings" ADD CONSTRAINT "bid_openings_opened_by_user_id_a_user_id_fk" FOREIGN KEY ("opened_by_user_id_a") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_openings" ADD CONSTRAINT "bid_openings_opened_by_user_id_b_user_id_fk" FOREIGN KEY ("opened_by_user_id_b") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_openings" ADD CONSTRAINT "bid_openings_bid_same_coproperty_fk" FOREIGN KEY ("bid_id","coproperty_id") REFERENCES "public"."vendor_bids"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_opening_approvals" ADD CONSTRAINT "bid_opening_approvals_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_opening_approvals" ADD CONSTRAINT "bid_opening_approvals_opener_user_id_user_id_fk" FOREIGN KEY ("opener_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_opening_approvals" ADD CONSTRAINT "bid_opening_approvals_bid_same_coproperty_fk" FOREIGN KEY ("bid_id","coproperty_id") REFERENCES "public"."vendor_bids"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_accounts" ADD CONSTRAINT "vendor_accounts_auth_user_id_user_id_fk" FOREIGN KEY ("auth_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_bids" ADD CONSTRAINT "vendor_bids_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_bids" ADD CONSTRAINT "vendor_bids_vendor_account_id_vendor_accounts_id_fk" FOREIGN KEY ("vendor_account_id") REFERENCES "public"."vendor_accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_bids" ADD CONSTRAINT "vendor_bids_invitation_same_coproperty_fk" FOREIGN KEY ("invitation_id","coproperty_id") REFERENCES "public"."vendor_invitations"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_invitations" ADD CONSTRAINT "vendor_invitations_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_invitations" ADD CONSTRAINT "vendor_invitations_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vendor_bids_coproperty_invitation_idx" ON "vendor_bids" USING btree ("coproperty_id","invitation_id");--> statement-breakpoint
CREATE INDEX "vendor_invitation_coproperty_expires_idx" ON "vendor_invitations" USING btree ("coproperty_id","expires_at");--> statement-breakpoint
CREATE POLICY "bid_openings_tenant_isolation" ON "bid_openings" AS PERMISSIVE FOR ALL TO public USING ("bid_openings"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("bid_openings"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "bid_opening_approvals_tenant_isolation" ON "bid_opening_approvals" AS PERMISSIVE FOR ALL TO public USING ("bid_opening_approvals"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("bid_opening_approvals"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "vendor_accounts_self" ON "vendor_accounts" AS PERMISSIVE FOR ALL TO public USING ("vendor_accounts"."auth_user_id" = current_setting('app.user_id', true)) WITH CHECK ("vendor_accounts"."auth_user_id" = current_setting('app.user_id', true));--> statement-breakpoint
CREATE POLICY "vendor_bids_tenant_isolation" ON "vendor_bids" AS PERMISSIVE FOR ALL TO public USING ("vendor_bids"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("vendor_bids"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "vendor_bids_hidden_until_opened" ON "vendor_bids" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from "bid_openings" as o where o.bid_id = "vendor_bids"."id") or "vendor_bids"."id" = nullif(current_setting('app.vendor_countersign_bid_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "vendor_invitation_tenant_isolation" ON "vendor_invitations" AS PERMISSIVE FOR ALL TO public USING ("vendor_invitations"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("vendor_invitations"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "vendor_invitation_token_lookup" ON "vendor_invitations" AS PERMISSIVE FOR SELECT TO public USING ("vendor_invitations"."token_hash" = nullif(current_setting('app.vendor_invitation_token_hash', true), ''));
--> statement-breakpoint
-- M43 Portal del proveedor (spec §5). FORCE applies the policies to the owner too (G-TENANT, migration 0020).
-- vendor_accounts is global (no coproperty_id): its policy admits only the row of the signed-in vendor.
ALTER TABLE "vendor_accounts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "vendor_invitations" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "vendor_bids" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bid_openings" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "bid_opening_approvals" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- Bids are sealed and append-only for the app role: no UPDATE or DELETE. Openings are append-only too (RN-4, audit).
-- The app marks an invitation used by updating only used_at (single-use token, RN-1).
GRANT SELECT, INSERT, UPDATE ON "vendor_accounts" TO gestiaph_app;--> statement-breakpoint
-- contact_email (Ley 1581 personal data) is written at issuance and never read back by the app: no SELECT on that column.
-- The grant is per column, so a later table-level SELECT cannot be added by accident without a new migration.
GRANT INSERT ON "vendor_invitations" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT ("id", "coproperty_id", "token_hash", "scope_title", "closes_at", "expires_at", "used_at", "created_by", "country_code", "created_at") ON "vendor_invitations" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("used_at") ON "vendor_invitations" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "vendor_bids", "bid_openings" TO gestiaph_app;--> statement-breakpoint
-- A pending opening approval (presidente or secretario requests, the other one countersigns) is read, inserted and
-- deleted (consumed by the countersignature, or replaced once expired). It is never updated, so its terms cannot change.
GRANT SELECT, INSERT, DELETE ON "bid_opening_approvals" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "vendor_bids", "bid_openings" FROM gestiaph_app;--> statement-breakpoint
-- Vendor-portal actions in the access audit trail (tenant/audit.ts). The token and contact data never go in it.
-- vendor.bid.unseal_failed: a countersignature refused by the integrity check (vendor-bid-seal.ts).
ALTER TABLE "access_audit_log" DROP CONSTRAINT "access_audit_log_action_check";--> statement-breakpoint
ALTER TABLE "access_audit_log" ADD CONSTRAINT "access_audit_log_action_check" CHECK ("access_audit_log"."action" in ('coproperty.switch','invitation.create','invitation.accept','vendor.invitation.create','vendor.bid.submit','vendor.bid.open_request','vendor.bid.open','vendor.bid.unseal_failed'));--> statement-breakpoint
-- Public quotas (security/public-rate-limit.ts) share rate_limit with Better Auth. UNIQUE(key) makes the counter upsert
-- race-safe. Duplicates left by the old non-unique index are removed first, keeping the newest counter per key.
DELETE FROM "rate_limit" AS a USING "rate_limit" AS b WHERE a."key" = b."key" AND (a."last_request" < b."last_request" OR (a."last_request" = b."last_request" AND a."id" < b."id"));--> statement-breakpoint
DROP INDEX IF EXISTS "rate_limit_key_idx";--> statement-breakpoint
ALTER TABLE "rate_limit" ADD CONSTRAINT "rate_limit_key_unique" UNIQUE("key");
--> statement-breakpoint
-- Global key-check table (no coproperty_id, no RLS): the app reads a version's check at boot and registers a new one.
-- Rows are never updated or deleted: a version's check is fixed once registered (assertSealKeyring, vendor-bid-seal-keys.ts).
CREATE TABLE "vendor_bid_seal_keys" (
	"key_version" integer PRIMARY KEY NOT NULL,
	"key_check" text NOT NULL,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_bid_seal_keys_version_check" CHECK ("vendor_bid_seal_keys"."key_version" >= 1),
	CONSTRAINT "vendor_bid_seal_keys_check_format" CHECK ("vendor_bid_seal_keys"."key_check" ~ '^[0-9a-f]{32}$')
);
--> statement-breakpoint
GRANT SELECT, INSERT ON "vendor_bid_seal_keys" TO gestiaph_app;
