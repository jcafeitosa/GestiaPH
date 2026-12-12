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
	"commitment" text NOT NULL,
	CONSTRAINT "bid_openings_bid_unique" UNIQUE("bid_id"),
	CONSTRAINT "bid_openings_amount_check" CHECK ("bid_openings"."amount_minor" >= 0),
	CONSTRAINT "bid_openings_currency_check" CHECK ("bid_openings"."currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "bid_openings_roles_check" CHECK ("bid_openings"."opened_by_role_a" in ('presidente_consejo', 'secretario_consejo') and "bid_openings"."opened_by_role_b" in ('presidente_consejo', 'secretario_consejo') and "bid_openings"."opened_by_role_a" <> "bid_openings"."opened_by_role_b"),
	CONSTRAINT "bid_openings_users_check" CHECK ("bid_openings"."opened_by_user_id_a" <> "bid_openings"."opened_by_user_id_b"),
	CONSTRAINT "bid_openings_commitment_format_check" CHECK ("bid_openings"."commitment" ~ '^[0-9a-f]{64}$')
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
	"bid_commitment" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"country_code" char(2) NOT NULL,
	CONSTRAINT "vendor_bids_invitation_unique" UNIQUE("invitation_id"),
	CONSTRAINT "vendor_bids_id_coproperty_uq" UNIQUE("id","coproperty_id"),
	CONSTRAINT "vendor_bids_idempotency_unique" UNIQUE("invitation_id","idempotency_key"),
	CONSTRAINT "vendor_bids_key_version_check" CHECK ("vendor_bids"."key_version" >= 1),
	CONSTRAINT "vendor_bids_commitment_format_check" CHECK ("vendor_bids"."bid_commitment" ~ '^[0-9a-f]{64}$'),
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
-- The countersignature proof (CEO decision 2026-12-11, CISO P1/P2). True when the session (app.user_id, app.coproperty_id,
-- both set by the application from the authenticated session) has a pending, unexpired approval for this bid, is not its
-- opener, and holds a consejo role in this coproperty that differs from the opener's, while the opener still holds his role.
-- The proof is the approval row and the memberships, never an app.* setting that names a bid. It knows nothing of the time
-- window: vendor_bid_countersignable adds it. SECURITY DEFINER: it reads approvals and memberships as the owner (FORCE RLS),
-- and only after the coproperty scope matches. Not granted to the app role: the definer functions and
-- vendor_bid_countersignable call it.
CREATE OR REPLACE FUNCTION "vendor_bid_approval_proof"(
  p_coproperty_id uuid,
  p_bid_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_user text := nullif(current_setting('app.user_id', true), '');
  v_approval bid_opening_approvals%ROWTYPE;
  v_roles_a text[];
  v_roles_b text[];
BEGIN
  IF v_user IS NULL OR nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RETURN false;
  END IF;
  SELECT * INTO v_approval FROM bid_opening_approvals AS a
  WHERE a.bid_id = p_bid_id AND a.coproperty_id = p_coproperty_id AND a.expires_at > now();
  IF NOT FOUND OR v_approval.opener_user_id = v_user THEN
    RETURN false;
  END IF;
  SELECT m.roles INTO v_roles_a FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = v_approval.opener_user_id;
  SELECT m.roles INTO v_roles_b FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = v_user;
  RETURN coalesce(v_approval.opener_role = ANY (v_roles_a), false)
    AND coalesce(EXISTS (
      SELECT 1 FROM unnest(v_roles_b) AS r
      WHERE r IN ('presidente_consejo', 'secretario_consejo') AND r <> v_approval.opener_role
    ), false);
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_bid_approval_proof"(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
-- The window gate of the countersignature (CEO decision 2026-12-11, asked explicitly: "vendor_bid_countersignable refuses with
-- now() <= closes_at"). It is true only after closes_at AND when the approval proof holds. The window comes from the caller:
-- the policy below passes the closes_at of the bid's invitation as a subquery on vendor_invitations. The function cannot read
-- vendor_bids itself, because that read is filtered by the policy that calls it (infinite recursion). A NULL closes_at is
-- refused. Granted to the app role because the policy runs as the querying user.
CREATE OR REPLACE FUNCTION "vendor_bid_countersignable"(
  p_coproperty_id uuid,
  p_bid_id uuid,
  p_closes_at timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
BEGIN
  IF p_closes_at IS NULL OR now() <= p_closes_at THEN
    RETURN false;
  END IF;
  RETURN vendor_bid_approval_proof(p_coproperty_id, p_bid_id);
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_bid_countersignable"(uuid, uuid, timestamptz) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_bid_countersignable"(uuid, uuid, timestamptz) TO gestiaph_app;--> statement-breakpoint
-- The bid is visible to a session that is not the countersigner only once it is opened, or once the countersignature window
-- (closes_at) has passed and the approval proof holds. The countersignature path sees it through vendor_bid_countersignable
-- (the approval row), not through a GUC: a session can set any app.* value.
CREATE POLICY "vendor_bids_hidden_until_opened" ON "vendor_bids" AS RESTRICTIVE FOR SELECT TO public USING (exists (select 1 from "bid_openings" as o where o.bid_id = "vendor_bids"."id") or "vendor_bid_countersignable"("vendor_bids"."coproperty_id", "vendor_bids"."id", (select i."closes_at" from "vendor_invitations" as i where i."id" = "vendor_bids"."invitation_id")));--> statement-breakpoint
-- Enumeration for the daily integrity audit (CEO decision 2026-12-11, condition B; CISO review item 3; vendor-bid-integrity-job.ts).
-- The job needs the coproperties that have openings, and it must not read the openings to learn them. bid_opening_index holds one
-- row per such coproperty: an id, the coproperty id and a timestamp, nothing else (no amounts, references or commitments).
-- An AFTER INSERT trigger on bid_openings keeps it (bid_opening_index_maintain, SECURITY DEFINER). Nothing else writes it.
-- The policy is keyed on current_user, never on a setting: a session can set any app.* value, which is why the GUC was refused.
-- Only the owner role passes it, and the app role has no grant on the table, so its SELECT is refused before the policy runs.
-- The owner's own statements can read the ids; the table holds nothing else.
CREATE TABLE "bid_opening_index" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bid_opening_index_coproperty_unique" UNIQUE ("coproperty_id"),
	CONSTRAINT "bid_opening_index_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
ALTER TABLE "bid_opening_index" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "bid_opening_index_owner_only" ON "bid_opening_index" AS PERMISSIVE FOR ALL TO public USING (current_user = 'gestiaph_owner') WITH CHECK (current_user = 'gestiaph_owner');--> statement-breakpoint
ALTER TABLE "bid_opening_index" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "bid_opening_index_maintain"()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
BEGIN
  INSERT INTO bid_opening_index (coproperty_id) VALUES (NEW.coproperty_id) ON CONFLICT (coproperty_id) DO NOTHING;
  RETURN NULL;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "bid_opening_index_maintain"() FROM PUBLIC;--> statement-breakpoint
CREATE TRIGGER "bid_openings_maintain_index" AFTER INSERT ON "bid_openings" FOR EACH ROW EXECUTE FUNCTION "bid_opening_index_maintain"();--> statement-breakpoint
INSERT INTO "bid_opening_index" ("coproperty_id") SELECT DISTINCT "coproperty_id" FROM "bid_openings" ON CONFLICT ("coproperty_id") DO NOTHING;--> statement-breakpoint
-- Ids only: the coproperties with at least one opening. Runs as the owner (the daily job); the app role has no EXECUTE.
CREATE OR REPLACE FUNCTION "vendor_bid_integrity_coproperties"()
RETURNS SETOF uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
BEGIN
  RETURN QUERY SELECT i.coproperty_id FROM bid_opening_index AS i ORDER BY 1;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_bid_integrity_coproperties"() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_bid_integrity_coproperties"() TO gestiaph_owner;--> statement-breakpoint
-- Persistent record of the integrity job's divergences (CISO review item 2). One row per divergent opening: ids only, no values.
-- Written by the owner connection inside the coproperty scope (vendor-bid-integrity-job.ts). gestiaph_app has no grant.
CREATE TABLE "vendor_bid_integrity_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"job" text NOT NULL,
	"bid_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vendor_bid_integrity_alerts_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action
);--> statement-breakpoint
CREATE INDEX "vendor_bid_integrity_alerts_coproperty_created_idx" ON "vendor_bid_integrity_alerts" USING btree ("coproperty_id","created_at");--> statement-breakpoint
ALTER TABLE "vendor_bid_integrity_alerts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "vendor_bid_integrity_alerts_tenant_isolation" ON "vendor_bid_integrity_alerts" AS PERMISSIVE FOR ALL TO public USING ("vendor_bid_integrity_alerts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("vendor_bid_integrity_alerts"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "vendor_bid_integrity_alerts" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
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
-- The app role reads only the columns it needs. bid_commitment is withheld (CEO decision 2026-12-11, limit RN-4): a
-- countersigner who could read the stored commitment could copy it with other values. The commitment check runs in
-- vendor_open_bid_countersigned, as the owner. Column privileges: INSERT is table-wide, SELECT is per column.
GRANT INSERT ON "vendor_bids" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT ("id", "coproperty_id", "invitation_id", "vendor_account_id", "sealed_payload_enc", "key_version", "idempotency_key", "submitted_at", "country_code") ON "vendor_bids" TO gestiaph_app;--> statement-breakpoint
-- bid_openings has no INSERT grant for the app role (CEO decision P2, RN-4): the only writer is vendor_open_bid_countersigned (end of
-- this file), a SECURITY DEFINER function that re-validates the opening and writes its audit row in the same statement.
-- bid_openings.commitment is withheld from the app role too (RN-4): the integrity audit (vendor-bid-integrity.ts) reads it as
-- the owner. Column privileges: the countersigner can read the revealed values of an opening, not the stored commitment.
GRANT SELECT ("id", "coproperty_id", "bid_id", "opened_by_role_a", "opened_by_role_b", "opened_by_user_id_a", "opened_by_user_id_b", "opened_at", "amount_minor", "currency", "document_ref") ON "bid_openings" TO gestiaph_app;--> statement-breakpoint
-- A pending opening approval (presidente or secretario requests, the other one countersigns) is read and inserted by the
-- app. It is never updated, so its terms cannot change, and the app never deletes one directly (CISO P2): consumption is
-- vendor_open_bid_countersigned and the replacement of an expired one is vendor_replace_expired_bid_approval (end of file).
GRANT SELECT, INSERT ON "bid_opening_approvals" TO gestiaph_app;--> statement-breakpoint
REVOKE DELETE ON "bid_opening_approvals" FROM gestiaph_app;--> statement-breakpoint
REVOKE UPDATE, DELETE ON "vendor_bids", "bid_openings" FROM gestiaph_app;--> statement-breakpoint
-- Vendor-portal actions in the access audit trail (tenant/audit.ts). The token and contact data never go in it.
-- vendor.bid.unseal_failed: a countersignature refused by the integrity check (vendor-bid-seal.ts).
-- details (jsonb, nullable) carries the opening's two openers and the refusal reason (P2b, CISO). Object only; no PII beyond
-- the internal user ids already in user_id, and never the amount, the document reference or the commitment.
ALTER TABLE "access_audit_log" ADD COLUMN "details" jsonb;--> statement-breakpoint
ALTER TABLE "access_audit_log" ADD CONSTRAINT "access_audit_log_details_check" CHECK ("access_audit_log"."details" IS NULL OR jsonb_typeof("access_audit_log"."details") = 'object');--> statement-breakpoint
ALTER TABLE "access_audit_log" DROP CONSTRAINT "access_audit_log_action_check";--> statement-breakpoint
ALTER TABLE "access_audit_log" ADD CONSTRAINT "access_audit_log_action_check" CHECK ("access_audit_log"."action" in ('coproperty.switch','invitation.create','invitation.accept','vendor.invitation.create','vendor.bid.submit','vendor.bid.open_request','vendor.bid.open','vendor.bid.open_refused','vendor.bid.unseal_failed','vendor.bid.open_request_cancelled','vendor.bid.commitment_divergence'));--> statement-breakpoint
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
GRANT SELECT, INSERT ON "vendor_bid_seal_keys" TO gestiaph_app;--> statement-breakpoint
-- Opening gate (RN-4, D-3 [DECIDIDO-CEO 2026-12-10, revogável]): the envelope opens only after closes_at. Checked for every
-- insert into bid_openings, whatever the writer, so no path can open a bid before its invitation closes. The bid is read
-- under the same policies as any reader: the restrictive policy admits it while the countersigner's approval exists (no GUC).
-- A bid that cannot be read is a refusal (fail closed).
CREATE OR REPLACE FUNCTION "bid_openings_require_closed_invitation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_closes_at timestamptz;
BEGIN
  SELECT i.closes_at INTO v_closes_at
  FROM vendor_bids AS b
  JOIN vendor_invitations AS i ON i.id = b.invitation_id
  WHERE b.id = NEW.bid_id AND b.coproperty_id = NEW.coproperty_id;
  -- The foreign key guarantees the bid exists, so an invisible row means it is still closing (vendor_bids_hidden_until_opened).
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bid_openings: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'bid_openings_after_close';
  END IF;
  IF now() <= v_closes_at THEN
    RAISE EXCEPTION 'bid_openings: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'bid_openings_after_close';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "bid_openings_require_closed_invitation" BEFORE INSERT ON "bid_openings" FOR EACH ROW EXECUTE FUNCTION "bid_openings_require_closed_invitation"();--> statement-breakpoint
-- The one way to open a bid (D-12, RN-4, CEO decision 2026-12-11). It consumes the pending approval and writes the opening in
-- ONE function, as the table owner (SECURITY DEFINER): the app role has no INSERT on bid_openings and no DELETE on
-- bid_opening_approvals. Checks, in this order. Any refusal raises with a stable CONSTRAINT name; the whole statement rolls
-- back, so the approval stays pending.
--   scope        app.coproperty_id = p_coproperty_id.
--   session      app.user_id = p_countersigner_user (the countersigner is the session user).
--   role         p_countersigner_role is one of the two consejo roles (not_consejo).
--   approval     the approval of p_bid_id in p_coproperty_id is locked (FOR UPDATE). It exists (not_requested), has not expired
--                (expired), and the countersigner is neither its opener (same user) nor declares the opener's role
--                (dual_approval_required). A foreign-coproperty bid has no approval here: not_requested.
--   members      the countersigner holds p_countersigner_role here, and the opener still holds his role. Both memberships are
--                locked FOR SHARE until the transaction ends (not_consejo, opener_not_member).
--   bid          the bid is readable here (bid_not_visible); closes_at has passed (before_close).
--   commitment   the stored bid_commitment equals p_commitment, the HMAC the application recomputed from the unsealed amount,
--                currency and document_ref (commitment_mismatch). The key is not in the database, so this function cannot
--                recompute the commitment itself. The limit is in the spec (RN-4): the app role cannot read the stored value.
-- Then it inserts the opening (the bid_openings trigger checks the window again, while the approval still exists), deletes
-- the approval, and writes ONE vendor.bid.open audit row naming both openers (P2b).
-- lock_timeout and idle_in_transaction_session_timeout bound the locks and the idle transaction (CISO P2a).
CREATE OR REPLACE FUNCTION "vendor_open_bid_countersigned"(
  p_coproperty_id uuid,
  p_bid_id uuid,
  p_countersigner_user text,
  p_countersigner_role text,
  p_amount_minor bigint,
  p_currency char(3),
  p_document_ref text,
  p_commitment text
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_approval bid_opening_approvals%ROWTYPE;
  v_roles_a text[];
  v_roles_b text[];
  v_closes_at timestamptz;
  v_stored_commitment text;
  v_opening_id uuid;
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid_countersigned.scope';
  END IF;
  IF nullif(current_setting('app.user_id', true), '') IS DISTINCT FROM p_countersigner_user THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the countersigner is not the session user'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid_countersigned.countersigner_mismatch';
  END IF;
  IF p_countersigner_role IS NULL OR p_countersigner_role NOT IN ('presidente_consejo', 'secretario_consejo') THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the countersign role is not a consejo role'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid_countersigned.not_consejo';
  END IF;

  SELECT * INTO v_approval FROM bid_opening_approvals AS a
  WHERE a.bid_id = p_bid_id AND a.coproperty_id = p_coproperty_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: no pending approval for this bid'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.not_requested';
  END IF;
  IF v_approval.expires_at <= now() THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the approval has expired'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.expired';
  END IF;
  IF v_approval.opener_user_id = p_countersigner_user OR v_approval.opener_role = p_countersigner_role THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the countersigner must be another person in the other consejo role'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.dual_approval_required';
  END IF;

  SELECT m.roles INTO v_roles_b FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = p_countersigner_user
  FOR SHARE;
  IF NOT coalesce(p_countersigner_role = ANY (v_roles_b), false) THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the countersigner does not hold the consejo role here'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid_countersigned.not_consejo';
  END IF;
  SELECT m.roles INTO v_roles_a FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = v_approval.opener_user_id
  FOR SHARE;
  IF NOT coalesce(v_approval.opener_role = ANY (v_roles_a), false) THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the opener no longer holds his consejo role here'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid_countersigned.opener_not_member';
  END IF;

  SELECT i.closes_at, b.bid_commitment INTO v_closes_at, v_stored_commitment
  FROM vendor_bids AS b
  JOIN vendor_invitations AS i ON i.id = b.invitation_id
  WHERE b.id = p_bid_id AND b.coproperty_id = p_coproperty_id;
  -- The approval's foreign key guarantees the bid exists, so an invisible row means the bid is still closing (the policy
  -- vendor_bids_hidden_until_opened hides it until closes_at): before_close.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.before_close';
  END IF;
  IF now() <= v_closes_at THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.before_close';
  END IF;
  IF v_stored_commitment IS DISTINCT FROM p_commitment THEN
    RAISE EXCEPTION 'vendor_open_bid_countersigned: the commitment does not match the sealed bid'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid_countersigned.commitment_mismatch';
  END IF;

  -- The insert comes before the delete: the bid_openings trigger reads the bid while the approval still exists.
  -- commitment stores p_commitment, the value just compared with the stored one (so it equals bid_commitment here). The
  -- integrity audit recomputes it with the app's key over these stored values (vendor-bid-integrity.ts).
  INSERT INTO bid_openings (
    coproperty_id, bid_id, opened_by_role_a, opened_by_role_b, opened_by_user_id_a, opened_by_user_id_b,
    opened_at, amount_minor, currency, document_ref, commitment
  ) VALUES (
    p_coproperty_id, p_bid_id, v_approval.opener_role, p_countersigner_role, v_approval.opener_user_id, p_countersigner_user,
    now(), p_amount_minor, p_currency, p_document_ref, p_commitment
  )
  RETURNING id INTO v_opening_id;

  DELETE FROM bid_opening_approvals AS a WHERE a.id = v_approval.id;

  -- One row, both openers (P2b). Jurisdiction of the vendor portal is CO (spec M43). No IP: the trail holds no PII here.
  INSERT INTO access_audit_log (user_id, coproperty_id, action, country_code, ip_address, details)
  VALUES (
    p_countersigner_user, p_coproperty_id, 'vendor.bid.open', 'CO', NULL,
    jsonb_build_object(
      'bid_id', p_bid_id,
      'opener_user_id_a', v_approval.opener_user_id,
      'opener_role_a', v_approval.opener_role,
      'opener_user_id_b', p_countersigner_user,
      'opener_role_b', p_countersigner_role
    )
  );

  RETURN v_opening_id;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_open_bid_countersigned"(uuid, uuid, text, text, bigint, char, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_open_bid_countersigned"(uuid, uuid, text, text, bigint, char, text, text) TO gestiaph_app;
--> statement-breakpoint
-- The sealed read of the countersignature (CEO decision 2026-12-11, CISO P2). The app reads a sealed row only here, and only
-- when vendor_bid_countersignable proves the pending approval for this session. Returns the sealed payload, its key version,
-- the invitation (the AAD of the payload) and closes_at. It does NOT return bid_commitment: the countersigner must not be able
-- to copy the stored commitment (spec RN-4, limits). It depends on no bypass policy: the row is visible through the approval
-- proof in vendor_bids_hidden_until_opened.
-- Opening gate in the database (CISO item 1, RN-4): the sealed payload is not returned while now() <= closes_at. The check
-- comes after the approval proof and before the RETURN, so a refusal before close never hands the ciphertext to the caller
-- (vendor_read_sealed_bid.before_close). The window is the same one vendor_open_bid_countersigned and the bid_openings trigger check.
CREATE OR REPLACE FUNCTION "vendor_read_sealed_bid"(
  p_coproperty_id uuid,
  p_bid_id uuid
)
RETURNS TABLE (invitation_id uuid, sealed_payload_enc text, key_version integer, closes_at timestamptz)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_closes_at timestamptz;
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_read_sealed_bid: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_read_sealed_bid.scope';
  END IF;
  IF NOT vendor_bid_approval_proof(p_coproperty_id, p_bid_id) THEN
    RAISE EXCEPTION 'vendor_read_sealed_bid: no countersignature is pending for this session'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_read_sealed_bid.not_requested';
  END IF;
  -- The proof holds, so the bid exists (the approval's foreign key). The row is hidden by vendor_bids_hidden_until_opened
  -- until closes_at, so a proven countersigner who sees no row has a bid that is still closing.
  SELECT i.closes_at INTO v_closes_at
  FROM vendor_bids AS b
  JOIN vendor_invitations AS i ON i.id = b.invitation_id
  WHERE b.id = p_bid_id AND b.coproperty_id = p_coproperty_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'vendor_read_sealed_bid: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_read_sealed_bid.before_close';
  END IF;
  IF now() <= v_closes_at THEN
    RAISE EXCEPTION 'vendor_read_sealed_bid: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_read_sealed_bid.before_close';
  END IF;
  RETURN QUERY
    SELECT b.invitation_id, b.sealed_payload_enc, b.key_version, i.closes_at
    FROM vendor_bids AS b
    JOIN vendor_invitations AS i ON i.id = b.invitation_id
    WHERE b.id = p_bid_id AND b.coproperty_id = p_coproperty_id;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_read_sealed_bid"(uuid, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_read_sealed_bid"(uuid, uuid) TO gestiaph_app;
--> statement-breakpoint
-- Membership lock for step 1 of the opening (D-12). gestiaph_app has no UPDATE on memberships (0082), and PostgreSQL
-- requires UPDATE privilege for FOR SHARE, so the lock is taken here, as the table owner. It only ever looks at the
-- session user (app.user_id): the caller cannot name another user, so the function is not a membership probe. Returns
-- true when the session user holds p_role in p_coproperty_id. The countersigner is checked by vendor_open_bid_countersigned.
-- Scope: the coproperty GUC must be p_coproperty_id, and app.user_id must be set. The lock lasts until the caller's
-- transaction ends. lock_timeout and idle_in_transaction_session_timeout as in vendor_open_bid_countersigned (CISO P2a).
CREATE OR REPLACE FUNCTION "vendor_lock_opener_membership"(
  p_coproperty_id uuid,
  p_role text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_user text := nullif(current_setting('app.user_id', true), '');
  v_roles text[];
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_lock_opener_membership: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_lock_opener_membership.scope';
  END IF;
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'vendor_lock_opener_membership: no session user'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_lock_opener_membership.no_session_user';
  END IF;
  SELECT m.roles INTO v_roles FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = v_user FOR SHARE;
  RETURN coalesce(p_role = ANY (v_roles), false);
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_lock_opener_membership"(uuid, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_lock_opener_membership"(uuid, text) TO gestiaph_app;--> statement-breakpoint
-- Replacement of an EXPIRED approval by a new request (requestOpening). Pending approvals are never removed here: the
-- delete matches expires_at <= now(). Returns false when there was nothing expired to remove (the caller's insert then
-- reports already_requested through its unique key). On success it writes ONE access_audit_log row,
-- vendor.bid.open_request_cancelled, naming both openers known at that point: the expired approval's opener (_a) and the
-- requester who replaces it (_b). Scope: app.coproperty_id; the requester must be the session user (app.user_id).
CREATE OR REPLACE FUNCTION "vendor_replace_expired_bid_approval"(
  p_coproperty_id uuid,
  p_bid_id uuid,
  p_user_b text,
  p_role_b text
)
RETURNS boolean
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_opener_user text;
  v_opener_role text;
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_replace_expired_bid_approval: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_replace_expired_bid_approval.scope';
  END IF;
  IF nullif(current_setting('app.user_id', true), '') IS DISTINCT FROM p_user_b THEN
    RAISE EXCEPTION 'vendor_replace_expired_bid_approval: the requester is not the session user'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_replace_expired_bid_approval.requester_mismatch';
  END IF;

  DELETE FROM bid_opening_approvals AS a
  WHERE a.bid_id = p_bid_id AND a.coproperty_id = p_coproperty_id AND a.expires_at <= now()
  RETURNING a.opener_user_id, a.opener_role INTO v_opener_user, v_opener_role;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO access_audit_log (user_id, coproperty_id, action, country_code, ip_address, details)
  VALUES (
    p_user_b, p_coproperty_id, 'vendor.bid.open_request_cancelled', 'CO', NULL,
    jsonb_build_object(
      'bid_id', p_bid_id,
      'reason', 'expired',
      'opener_user_id_a', v_opener_user,
      'opener_role_a', v_opener_role,
      'opener_user_id_b', p_user_b,
      'opener_role_b', p_role_b
    )
  );
  RETURN true;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_replace_expired_bid_approval"(uuid, uuid, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_replace_expired_bid_approval"(uuid, uuid, text, text) TO gestiaph_app;
