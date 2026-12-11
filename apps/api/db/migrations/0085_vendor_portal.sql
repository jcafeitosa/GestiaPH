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
GRANT SELECT, INSERT ON "vendor_bids" TO gestiaph_app;--> statement-breakpoint
-- bid_openings has no INSERT grant for the app role (CEO decision P2, RN-4): the only writer is vendor_open_bid (end of
-- this file), a SECURITY DEFINER function that re-validates the opening and writes its audit row in the same statement.
GRANT SELECT ON "bid_openings" TO gestiaph_app;--> statement-breakpoint
-- A pending opening approval (presidente or secretario requests, the other one countersigns) is read and inserted by the
-- app. It is never updated, so its terms cannot change, and the app never deletes one directly (CISO P2): consumption is
-- vendor_consume_bid_approval and the replacement of an expired one is vendor_replace_expired_bid_approval (end of file).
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
ALTER TABLE "access_audit_log" ADD CONSTRAINT "access_audit_log_action_check" CHECK ("access_audit_log"."action" in ('coproperty.switch','invitation.create','invitation.accept','vendor.invitation.create','vendor.bid.submit','vendor.bid.open_request','vendor.bid.open','vendor.bid.open_refused','vendor.bid.unseal_failed','vendor.bid.open_request_cancelled'));--> statement-breakpoint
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
-- under the same policies as the countersignature: this statement opens the restrictive bid policy for this one bid, and
-- the tenant policy needs the coproperty GUC. A bid that cannot be read is a refusal (fail closed).
CREATE OR REPLACE FUNCTION "bid_openings_require_closed_invitation"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_closes_at timestamptz;
BEGIN
  PERFORM set_config('app.vendor_countersign_bid_id', NEW.bid_id::text, true);
  SELECT i.closes_at INTO v_closes_at
  FROM vendor_bids AS b
  JOIN vendor_invitations AS i ON i.id = b.invitation_id
  WHERE b.id = NEW.bid_id AND b.coproperty_id = NEW.coproperty_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bid_openings: bid is not readable in this coproperty'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'bid_openings_bid_not_visible';
  END IF;
  IF now() <= v_closes_at THEN
    RAISE EXCEPTION 'bid_openings: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'bid_openings_after_close';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "bid_openings_require_closed_invitation" BEFORE INSERT ON "bid_openings" FOR EACH ROW EXECUTE FUNCTION "bid_openings_require_closed_invitation"();--> statement-breakpoint
-- The one way to open a bid (D-12, RN-4, CEO decision P2). Runs as the table owner (SECURITY DEFINER), so the app role has
-- no INSERT on bid_openings. It re-validates the opening, in this order; any refusal raises an exception, which rolls the
-- whole statement back, so the approval stays pending:
--   scope       the coproperty GUC is p_coproperty_id, and the countersigner p_user_b is the session user;
--   approval    vendor_consume_bid_approval consumed the pending approval of this bid earlier in the transaction, and it
--               named p_user_a and p_role_a (recorded in app.vendor_consumed_approval; this function does not delete it);
--   pair        two different consejo roles and two different users (D-3);
--   members     both users hold their declared role in p_coproperty_id (FOR SHARE: no revoke between check and write);
--   window      now() is after the invitation's closes_at (the trigger above checks it again);
--   commitment  the bid_commitment stored on vendor_bids equals p_commitment, the HMAC the app recomputed from the unsealed
--               values (M43 RN-2, commitment). A tampered row or a direct owner write fails here.
-- Then it inserts the opening and writes ONE vendor.bid.open audit row whose details name both openers (user ids and
-- roles) and the bid. Amount, currency and reference come from the app, which unseals the payload (the key is not in the
-- database); the commitment is what binds those values to the bid at submit time.
-- Refusals are raised with a stable CONSTRAINT name (vendor_open_bid.<reason>), mapped by name in the repository.
-- lock_timeout and idle_in_transaction_session_timeout bound how long a SECURITY DEFINER lock or an idle transaction can
-- hold rows of the bid tables (CISO P2a); they apply for the duration of the call only.
CREATE OR REPLACE FUNCTION "vendor_open_bid"(
  p_coproperty_id uuid,
  p_bid_id uuid,
  p_role_a text,
  p_user_a text,
  p_role_b text,
  p_user_b text,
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
  v_consumed jsonb;
  v_roles_a text[];
  v_roles_b text[];
  v_closes_at timestamptz;
  v_stored_commitment text;
  v_opening_id uuid;
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_open_bid: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid.scope';
  END IF;
  IF nullif(current_setting('app.user_id', true), '') IS DISTINCT FROM p_user_b THEN
    RAISE EXCEPTION 'vendor_open_bid: the countersigner is not the session user'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid.countersigner_mismatch';
  END IF;
  -- Opens the restrictive bid policy for this one bid (as readSealedRow does). Transaction-local.
  PERFORM set_config('app.vendor_countersign_bid_id', p_bid_id::text, true);

  -- The approval was consumed earlier in this transaction by vendor_consume_bid_approval, which records the bid and the
  -- opener it removed. This function never deletes an approval itself, so a call without that consumption is refused.
  v_consumed := nullif(current_setting('app.vendor_consumed_approval', true), '')::jsonb;
  IF v_consumed IS NULL OR v_consumed->>'bid_id' IS DISTINCT FROM p_bid_id::text THEN
    RAISE EXCEPTION 'vendor_open_bid: no consumed approval for this bid'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.not_requested';
  END IF;
  IF v_consumed->>'opener_user_id' IS DISTINCT FROM p_user_a OR v_consumed->>'opener_role' IS DISTINCT FROM p_role_a THEN
    RAISE EXCEPTION 'vendor_open_bid: the approval names another opener'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.approval_mismatch';
  END IF;

  IF p_role_a IS NULL OR p_role_a NOT IN ('presidente_consejo', 'secretario_consejo')
     OR p_role_b IS NULL OR p_role_b NOT IN ('presidente_consejo', 'secretario_consejo') THEN
    RAISE EXCEPTION 'vendor_open_bid: a role is outside the consejo'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid.forbidden_role';
  END IF;
  IF p_role_a = p_role_b OR p_user_a = p_user_b THEN
    RAISE EXCEPTION 'vendor_open_bid: the pair is not two distinct people in two distinct roles'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.dual_approval_required';
  END IF;

  SELECT m.roles INTO v_roles_a FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = p_user_a FOR SHARE;
  SELECT m.roles INTO v_roles_b FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = p_user_b FOR SHARE;
  IF NOT coalesce(p_role_a = ANY (v_roles_a), false) OR NOT coalesce(p_role_b = ANY (v_roles_b), false) THEN
    RAISE EXCEPTION 'vendor_open_bid: an opener does not hold the declared consejo role here'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_open_bid.opener_not_member';
  END IF;

  SELECT i.closes_at, b.bid_commitment INTO v_closes_at, v_stored_commitment
  FROM vendor_bids AS b
  JOIN vendor_invitations AS i ON i.id = b.invitation_id
  WHERE b.id = p_bid_id AND b.coproperty_id = p_coproperty_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'vendor_open_bid: the bid is not readable in this coproperty'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.bid_not_visible';
  END IF;
  IF now() <= v_closes_at THEN
    RAISE EXCEPTION 'vendor_open_bid: the envelope opens only after closes_at'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.before_close';
  END IF;
  IF v_stored_commitment IS DISTINCT FROM p_commitment THEN
    RAISE EXCEPTION 'vendor_open_bid: the commitment does not match the sealed bid'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_open_bid.commitment_mismatch';
  END IF;

  INSERT INTO bid_openings (
    coproperty_id, bid_id, opened_by_role_a, opened_by_role_b, opened_by_user_id_a, opened_by_user_id_b,
    opened_at, amount_minor, currency, document_ref
  ) VALUES (
    p_coproperty_id, p_bid_id, p_role_a, p_role_b, p_user_a, p_user_b,
    now(), p_amount_minor, p_currency, p_document_ref
  )
  RETURNING id INTO v_opening_id;

  -- One row, both openers (P2b). Jurisdiction of the vendor portal is CO (spec M43). No IP: the trail holds no PII here.
  INSERT INTO access_audit_log (user_id, coproperty_id, action, country_code, ip_address, details)
  VALUES (
    p_user_b, p_coproperty_id, 'vendor.bid.open', 'CO', NULL,
    jsonb_build_object(
      'bid_id', p_bid_id,
      'opener_user_id_a', p_user_a,
      'opener_role_a', p_role_a,
      'opener_user_id_b', p_user_b,
      'opener_role_b', p_role_b
    )
  );

  RETURN v_opening_id;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_open_bid"(uuid, uuid, text, text, text, text, bigint, char, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_open_bid"(uuid, uuid, text, text, text, text, bigint, char, text, text) TO gestiaph_app;
--> statement-breakpoint
-- Membership lock for step 1 of the opening (D-12). gestiaph_app has no UPDATE on memberships (0082), and PostgreSQL
-- requires UPDATE privilege for FOR SHARE, so the lock is taken here, as the table owner. It only ever looks at the
-- session user (app.user_id): the caller cannot name another user, so the function is not a membership probe. Returns
-- true when the session user holds p_role in p_coproperty_id. The second opener is checked by vendor_open_bid (step 2).
-- Scope: the coproperty GUC must be p_coproperty_id, and app.user_id must be set. The lock lasts until the caller's
-- transaction ends. lock_timeout and idle_in_transaction_session_timeout as in vendor_open_bid (CISO P2a).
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
-- The only way to remove a pending approval for the countersignature (CISO P2; the app role has no DELETE). Runs as the table
-- owner and re-checks, in this order: the coproperty scope (app.coproperty_id = p_coproperty_id); the countersigner (p_user_b
-- is the session user, app.user_id); the declared countersign role p_role_b is one of the two consejo roles and the session
-- user holds it in p_coproperty_id (memberships row locked FOR SHARE until the transaction ends: not_consejo, so a consejo
-- member of another coproperty, or a tenant member with admin_ph or staff, cannot consume); the approval of p_bid_id exists,
-- is pending and has not expired (now()); the countersigner is not the opener (D-3), and p_role_b is the role_b expectation
-- of the approval: the consejo role other than the opener's (dual_approval_required). It locks the row (FOR UPDATE), deletes
-- it and returns its opener. A refusal raises and nothing is deleted. On success it records the bid and the opener in the
-- transaction-local setting app.vendor_consumed_approval, which vendor_open_bid requires. The countersignature calls this
-- first, in the same transaction as the opening, so a refused opening puts the approval back.
CREATE OR REPLACE FUNCTION "vendor_consume_bid_approval"(
  p_coproperty_id uuid,
  p_bid_id uuid,
  p_user_b text,
  p_role_b text
)
RETURNS TABLE (opener_user_id text, opener_role text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_approval bid_opening_approvals%ROWTYPE;
  v_roles_b text[];
BEGIN
  IF nullif(current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM p_coproperty_id THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: coproperty scope does not match'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_consume_bid_approval.scope';
  END IF;
  IF nullif(current_setting('app.user_id', true), '') IS DISTINCT FROM p_user_b THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the countersigner is not the session user'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_consume_bid_approval.countersigner_mismatch';
  END IF;
  -- The declared role must be a consejo role (the same set as vendor_open_bid) that the session user holds here (D-3, RN-4).
  IF p_role_b IS NULL OR p_role_b NOT IN ('presidente_consejo', 'secretario_consejo') THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the countersign role is not a consejo role'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_consume_bid_approval.not_consejo';
  END IF;
  SELECT m.roles INTO v_roles_b FROM memberships AS m
  WHERE m.coproperty_id = p_coproperty_id AND m.user_id = p_user_b FOR SHARE;
  IF NOT coalesce(p_role_b = ANY (v_roles_b), false) THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the countersigner does not hold the consejo role here'
      USING ERRCODE = 'insufficient_privilege', CONSTRAINT = 'vendor_consume_bid_approval.not_consejo';
  END IF;

  SELECT * INTO v_approval FROM bid_opening_approvals AS a
  WHERE a.bid_id = p_bid_id AND a.coproperty_id = p_coproperty_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: no pending approval for this bid'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_consume_bid_approval.not_requested';
  END IF;
  IF v_approval.expires_at <= now() THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the approval has expired'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_consume_bid_approval.expired';
  END IF;
  -- Two distinct people (D-3): the opener cannot consume his own approval.
  IF v_approval.opener_user_id = p_user_b THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the countersigner is the opener'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_consume_bid_approval.dual_approval_required';
  END IF;
  -- Two distinct roles (D-3): the countersign role is the one the approval expects, the consejo role other than the opener's.
  IF v_approval.opener_role = p_role_b THEN
    RAISE EXCEPTION 'vendor_consume_bid_approval: the countersign role is the opener''s role'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'vendor_consume_bid_approval.dual_approval_required';
  END IF;

  DELETE FROM bid_opening_approvals AS a WHERE a.id = v_approval.id;
  PERFORM set_config('app.vendor_consumed_approval', jsonb_build_object(
    'bid_id', p_bid_id,
    'opener_user_id', v_approval.opener_user_id,
    'opener_role', v_approval.opener_role
  )::text, true);
  RETURN QUERY SELECT v_approval.opener_user_id, v_approval.opener_role;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "vendor_consume_bid_approval"(uuid, uuid, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "vendor_consume_bid_approval"(uuid, uuid, text, text) TO gestiaph_app;--> statement-breakpoint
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
