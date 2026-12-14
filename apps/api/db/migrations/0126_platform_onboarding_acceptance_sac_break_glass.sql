-- #300/#301/#302/#304: M62 onboarding steps, real administrator acceptance (terms + DPA, Ley 1581) and the
-- single L0 break-glass mechanism of M33. Slot 0126 of the live migration queue.
--
-- The tables below are platform data and are not declared in schema.ts (same as platform_client_account and
-- platform_support_session): their DDL, policies, grants, triggers and functions are hand-written here.
-- Rule C (ADR-001): every new policy is TO gestiaph_app, except the definer policies of the owner, which are
-- TO gestiaph_owner and pinned to the relation owner (justified in the PR body).
--
-- Who can do what:
--   * platform_admin_invitation: an operator creates one invitation per account (partial unique index) and L0
--     roles read it. Only the definer function accepts it; the app role can only expire it after a failed e-mail.
--   * platform_admin_acceptance: appended only by platform_accept_admin_invitation (definer), read by L0 roles,
--     never updated or deleted (append-only trigger).
--   * platform_support_session: a break-glass row requires the support_break_glass grant (trigger), so the audited
--     support session stays the single L0 mechanism (no second break-glass flow).
--   * platform_tenant_counts: SECURITY DEFINER observer of the tenant shell. It returns counts only (never tenant
--     fields), which is the minimal signal ADR-050 allows for the units_imported and sedes_configured steps.

-- Role catalogue: break-glass joins the platform grants (roles.ts SUPPORT_BREAK_GLASS). Generated from schema.ts.
ALTER TABLE "platform_role_grant" DROP CONSTRAINT "platform_role_grant_role_check";--> statement-breakpoint
ALTER TABLE "platform_role_grant" ADD CONSTRAINT "platform_role_grant_role_check" CHECK ("platform_role_grant"."role" in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance', 'platform_sales', 'support_break_glass'));--> statement-breakpoint
-- #304: the L0 desk (support, break-glass) must resolve the client coproperty before opening its support session.
-- Rule C: TO gestiaph_app with the platform-role predicate, precedent coproperties_platform_operator_read.
CREATE POLICY "coproperties_platform_support_read" ON "coproperties" AS PERMISSIVE FOR SELECT TO "gestiaph_app" USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_support', 'support_break_glass')));--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------------------------
-- #300/#301: administrator invitation at the management-company level (ADR-050 consequence: memberships need a
-- coproperty, so the invitation lives on the platform account) and the acceptance record it produces.
CREATE TABLE "platform_admin_invitation" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id") ON DELETE CASCADE,
  "email" text NOT NULL,
  "token_hash" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "created_by" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "expires_at" timestamp with time zone NOT NULL,
  "accepted_by" text,
  "accepted_at" timestamp with time zone,
  CONSTRAINT "platform_admin_invitation_email_check" CHECK ("email" = lower(btrim("email")) AND "email" LIKE '%@%' AND char_length("email") <= 320),
  CONSTRAINT "platform_admin_invitation_token_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "platform_admin_invitation_status_check" CHECK ("status" in ('pending', 'accepted', 'expired')),
  CONSTRAINT "platform_admin_invitation_expiry_check" CHECK ("expires_at" > "created_at"),
  CONSTRAINT "platform_admin_invitation_accepted_check" CHECK (("status" = 'accepted') = ("accepted_by" IS NOT NULL AND "accepted_at" IS NOT NULL)),
  CONSTRAINT "platform_admin_invitation_token_unique" UNIQUE ("token_hash")
);--> statement-breakpoint
-- One live invitation per account: a retry reuses or expires the previous one, it never stacks.
CREATE UNIQUE INDEX "platform_admin_invitation_one_pending" ON "platform_admin_invitation" ("account_id") WHERE "status" = 'pending';--> statement-breakpoint
CREATE TABLE "platform_admin_acceptance" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "account_id" uuid NOT NULL REFERENCES "platform_client_account"("id"),
  "invitation_id" uuid NOT NULL REFERENCES "platform_admin_invitation"("id"),
  "accepted_by_user_id" text NOT NULL,
  "accepted_by_email" text NOT NULL,
  "terms_version" text NOT NULL,
  "dpa_version" text NOT NULL,
  "ip_address" text NOT NULL,
  "user_agent" text NOT NULL,
  "payload_hash" char(64) NOT NULL,
  "accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "platform_admin_acceptance_invitation_unique" UNIQUE ("invitation_id"),
  CONSTRAINT "platform_admin_acceptance_email_check" CHECK (char_length("accepted_by_email") BETWEEN 3 AND 320),
  CONSTRAINT "platform_admin_acceptance_user_check" CHECK (char_length("accepted_by_user_id") BETWEEN 1 AND 128),
  CONSTRAINT "platform_admin_acceptance_terms_check" CHECK ("terms_version" ~ '^[A-Za-z0-9._-]{1,32}$'),
  CONSTRAINT "platform_admin_acceptance_dpa_check" CHECK ("dpa_version" ~ '^[A-Za-z0-9._-]{1,32}$'),
  CONSTRAINT "platform_admin_acceptance_ip_check" CHECK (char_length("ip_address") BETWEEN 1 AND 64),
  CONSTRAINT "platform_admin_acceptance_agent_check" CHECK (char_length("user_agent") BETWEEN 1 AND 300),
  CONSTRAINT "platform_admin_acceptance_hash_check" CHECK ("payload_hash" ~ '^[0-9a-f]{64}$')
);--> statement-breakpoint
ALTER TABLE "platform_admin_invitation" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_admin_invitation" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_admin_acceptance" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_admin_acceptance" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- L0 read: the platform desk follows the invitation and its acceptance.
CREATE POLICY "platform_admin_invitation_l0_select" ON "platform_admin_invitation" AS PERMISSIVE FOR SELECT TO "gestiaph_app" USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_admin_invitation_operator_insert" ON "platform_admin_invitation" AS PERMISSIVE FOR INSERT TO "gestiaph_app" WITH CHECK ("created_by" = current_setting('app.user_id', true) and exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Narrow update: only the status column is granted, so the operator can expire an undelivered invitation.
CREATE POLICY "platform_admin_invitation_operator_update" ON "platform_admin_invitation" AS PERMISSIVE FOR UPDATE TO "gestiaph_app" USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator')) WITH CHECK (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role = 'platform_operator'));--> statement-breakpoint
-- Owner policy for the SECURITY DEFINER acceptance: it is pinned to the relation owner, so only the definer path matches.
CREATE POLICY "platform_admin_invitation_definer_all" ON "platform_admin_invitation" AS PERMISSIVE FOR ALL TO "gestiaph_owner" USING (exists (select 1 from pg_class c where c.oid = 'platform_admin_invitation'::regclass and c.relowner = current_user::regrole)) WITH CHECK (exists (select 1 from pg_class c where c.oid = 'platform_admin_invitation'::regclass and c.relowner = current_user::regrole));--> statement-breakpoint
CREATE POLICY "platform_admin_acceptance_l0_select" ON "platform_admin_acceptance" AS PERMISSIVE FOR SELECT TO "gestiaph_app" USING (exists (select 1 from "platform_role_grant" as g where g.user_id = current_setting('app.user_id', true) and g.role in ('platform_operator', 'platform_support', 'platform_compliance')));--> statement-breakpoint
CREATE POLICY "platform_admin_acceptance_definer_insert" ON "platform_admin_acceptance" AS PERMISSIVE FOR INSERT TO "gestiaph_owner" WITH CHECK (exists (select 1 from pg_class c where c.oid = 'platform_admin_acceptance'::regclass and c.relowner = current_user::regrole));--> statement-breakpoint
-- The acceptance is evidence: no UPDATE or DELETE, for any role including the owner.
CREATE OR REPLACE FUNCTION "platform_admin_acceptance_append_only"() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'platform_admin_acceptance is append-only: % is not allowed', TG_OP;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_admin_acceptance_no_update_delete" BEFORE UPDATE OR DELETE ON "platform_admin_acceptance" FOR EACH ROW EXECUTE FUNCTION "platform_admin_acceptance_append_only"();--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_admin_invitation" TO "gestiaph_app";--> statement-breakpoint
GRANT UPDATE ("status") ON "platform_admin_invitation" TO "gestiaph_app";--> statement-breakpoint
GRANT SELECT ON "platform_admin_acceptance" TO "gestiaph_app";--> statement-breakpoint

-- Accepts the invitation and records the terms + DPA acceptance in one owner transaction. The caller has already
-- authenticated the invited person (Better Auth session) and put its user id in app.user_id. Same answer (P0002) for an
-- unknown, expired, used or wrongly-addressed invitation: the response does not reveal which one it is.
CREATE OR REPLACE FUNCTION "platform_accept_admin_invitation"(
  p_token_hash text,
  p_user_id text,
  p_email text,
  p_terms_version text,
  p_dpa_version text,
  p_ip text,
  p_user_agent text,
  p_payload_hash text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_inv platform_admin_invitation;
BEGIN
  IF p_user_id IS DISTINCT FROM current_setting('app.user_id', true) THEN
    RAISE EXCEPTION 'identity mismatch' USING ERRCODE = '42501';
  END IF;
  IF coalesce(p_terms_version, '') !~ '^[A-Za-z0-9._-]{1,32}$' OR coalesce(p_dpa_version, '') !~ '^[A-Za-z0-9._-]{1,32}$' THEN
    RAISE EXCEPTION 'invalid acceptance version' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_ip, '') = '' OR char_length(p_ip) > 64 OR coalesce(p_user_agent, '') = '' OR char_length(p_user_agent) > 300 THEN
    RAISE EXCEPTION 'invalid acceptance context' USING ERRCODE = '22023';
  END IF;
  IF coalesce(p_payload_hash, '') !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid payload hash' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_inv FROM platform_admin_invitation WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND OR v_inv.status <> 'pending' OR v_inv.expires_at <= now() THEN
    RAISE EXCEPTION 'invitation not found' USING ERRCODE = 'P0002';
  END IF;
  IF lower(btrim(coalesce(p_email, ''))) <> v_inv.email THEN
    RAISE EXCEPTION 'invitation not found' USING ERRCODE = 'P0002';
  END IF;

  UPDATE platform_admin_invitation
  SET status = 'accepted', accepted_by = p_user_id, accepted_at = now()
  WHERE id = v_inv.id;
  INSERT INTO platform_admin_acceptance
    (account_id, invitation_id, accepted_by_user_id, accepted_by_email, terms_version, dpa_version, ip_address, user_agent, payload_hash)
  VALUES
    (v_inv.account_id, v_inv.id, p_user_id, lower(btrim(p_email)), p_terms_version, p_dpa_version, p_ip, p_user_agent, p_payload_hash);
  RETURN v_inv.account_id;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "platform_accept_admin_invitation"(text, text, text, text, text, text, text, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_accept_admin_invitation"(text, text, text, text, text, text, text, text) TO "gestiaph_app";--> statement-breakpoint

-- Observes the tenant shell created for an account: counts only, never tenant fields (ADR-050). The caller must be the
-- platform operator running the step. Coproperties are visible through the platform-operator read policy; units are
-- counted once per coproperty by entering its tenant scope inside the definer function and restoring the caller's GUC.
CREATE OR REPLACE FUNCTION "platform_tenant_counts"(p_account_id uuid) RETURNS TABLE (units integer, sedes integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE
  v_user text := current_setting('app.user_id', true);
  v_ref uuid;
  v_prev text := coalesce(current_setting('app.coproperty_id', true), '');
  v_co uuid;
  v_units integer := 0;
  v_sedes integer := 0;
BEGIN
  IF v_user IS NULL OR v_user = '' OR NOT EXISTS (
    SELECT 1 FROM platform_role_grant g WHERE g.user_id = v_user AND g.role = 'platform_operator'
  ) THEN
    RAISE EXCEPTION 'platform_operator role required' USING ERRCODE = '42501';
  END IF;
  SELECT a.ref_id INTO v_ref FROM platform_client_account a WHERE a.id = p_account_id AND a.kind = 'management_company';
  IF v_ref IS NULL THEN
    RETURN QUERY SELECT 0, 0;
    RETURN;
  END IF;
  FOR v_co IN SELECT c.id FROM coproperties c WHERE c.management_company_id = v_ref ORDER BY c.id LOOP
    v_sedes := v_sedes + 1;
    PERFORM set_config('app.coproperty_id', v_co::text, true);
    SELECT v_units + count(*)::int INTO v_units FROM unit u WHERE u.coproperty_id = v_co;
  END LOOP;
  PERFORM set_config('app.coproperty_id', v_prev, true);
  RETURN QUERY SELECT v_units, v_sedes;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "platform_tenant_counts"(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_tenant_counts"(uuid) TO "gestiaph_app";--> statement-breakpoint

-- ---------------------------------------------------------------------------------------------------------------
-- #304: one L0 mechanism. The support session stays the only audited L0 door; break-glass is a property of it,
-- and only a support_break_glass holder can open one. The DB trigger checks the grant, not only the handler.
ALTER TABLE "platform_support_session" ADD COLUMN "break_glass" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "platform_support_session_break_glass_guard"() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.break_glass AND NOT EXISTS (
    SELECT 1 FROM platform_role_grant g
    WHERE g.user_id = current_setting('app.user_id', true) AND g.role = 'support_break_glass'
  ) THEN
    RAISE EXCEPTION 'support_break_glass role required' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "platform_support_session_break_glass_guard" BEFORE INSERT ON "platform_support_session" FOR EACH ROW EXECUTE FUNCTION "platform_support_session_break_glass_guard"();
