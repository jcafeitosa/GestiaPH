-- 0148: RF-114 (#386) — a suspended/closing/closed platform client account blocks tenant use.
--
-- app_enter_tenant_scope (0137) derived the tenant identity from the session token but never looked at
-- platform_client_account, so suspending a client in M59 changed a label in L0 and nothing else: every
-- tenant session kept working. This migration re-creates the function with the account check added: when a
-- platform_client_account row exists for the coproperty (kind='coproperty', ref_id = the coproperty) or for
-- its management company (kind='management_company', ref_id = the link's company) with status in
-- ('suspended', 'closing', 'closed'), the scope is refused with the same tenant_scope_denied message as
-- every other refusal (no oracle: the caller cannot tell a blocked account from a missing membership).
-- 'provisioning' is NOT blocked: the onboarding acceptance flow still needs the shell reachable, and a
-- provisioning account has no tenant users yet. No account row at all (legacy/demo tenants seeded without
-- M59) keeps working, as before.
--
-- Two SECURITY DEFINER helpers, same pattern as 0137 (owner-run, pinned search_path, EXECUTE only to
-- gestiaph_app, no PUBLIC grant):
-- - app_platform_account_status(coproperty_id, management_company_id) returns the status text (or NULL when
--   no account row matches) so the session/membership reads in JS can show a blocked coproperty as blocked
--   instead of offering it. platform_client_account is invisible to gestiaph_app without an L0 grant by
--   design (0035 policies), so a plain SELECT can never answer this; the function returns only the status
--   of the two ids the caller already proved through a membership.
-- - app_expire_pending_invitations(coproperty_id, management_company_id) is the offboarding step of
--   closing (RF-114): expiring every pending membership invitation of the account in one statement and
--   returning the count. membership_invitation is coproperty-isolated, so the platform transaction (nil
--   coproperty scope) could not touch rows of other copropperties of a management-company account.
--
-- Rule C: the two policies below are TO gestiaph_app and admit only the row the definer function asks for
-- through its dedicated GUC (the membership_invitation_by_token pattern of 0020): platform_client_account's
-- L0 policies hide every row from a tenant user, and membership_invitation is coproperty-isolated, so
-- without them the definer reads would see nothing in production. The functions are the documented
-- exception to plain reads (0137 precedent); the policy predicates are declared in schema.ts where the
-- table lives there (membership_invitation), and platform_client_account stays migration-only (0035).

CREATE POLICY "platform_client_account_scope_status_read" ON public.platform_client_account AS PERMISSIVE FOR SELECT TO gestiaph_app USING (
  (kind = 'coproperty' AND ref_id::text = nullif(current_setting('app.account_status_coproperty_id', true), ''))
  OR (kind = 'management_company' AND ref_id::text = nullif(current_setting('app.account_status_management_company_id', true), ''))
);

CREATE POLICY "membership_invitation_offboarding_update" ON public.membership_invitation AS PERMISSIVE FOR ALL TO gestiaph_app USING (
  management_company_id::text = nullif(current_setting('app.offboard_management_company_id', true), '')
) WITH CHECK (
  management_company_id::text = nullif(current_setting('app.offboard_management_company_id', true), '')
);

CREATE OR REPLACE FUNCTION public.app_enter_tenant_scope(p_session_token text, p_coproperty_id uuid)
RETURNS TABLE (user_id text, coproperty_id uuid, management_company_id uuid, roles text[])
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_user text;
  v_expires timestamp;
  v_management_company uuid;
  v_roles text[];
BEGIN
  IF p_session_token IS NULL OR p_session_token = '' OR length(p_session_token) > 512 OR p_coproperty_id IS NULL THEN
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  SELECT s.user_id, s.expires_at INTO v_user, v_expires
  FROM public."session" s
  WHERE s.token = p_session_token;

  IF v_user IS NULL OR v_expires <= (now() AT TIME ZONE 'UTC') THEN
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  PERFORM set_config('app.user_id', v_user, true);

  SELECT m.management_company_id, m.roles INTO v_management_company, v_roles
  FROM public.memberships m
  WHERE m.user_id = v_user AND m.coproperty_id = p_coproperty_id;

  IF v_management_company IS NULL THEN
    PERFORM set_config('app.user_id', '', true);
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  PERFORM set_config('app.coproperty_id', p_coproperty_id::text, true);

  IF NOT EXISTS (
    SELECT 1 FROM public.coproperty_management cm
    WHERE cm.coproperty_id = p_coproperty_id
      AND cm.management_company_id = v_management_company
      AND cm.status = 'ACTIVE'
      AND cm.ended_at IS NULL
  ) THEN
    PERFORM set_config('app.user_id', '', true);
    PERFORM set_config('app.coproperty_id', '', true);
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  -- RF-114 (#386): a suspended, closing or closed client account ends tenant use of every coproperty it
  -- backs. Checked for the coproperty-kind account of this coproperty and for the management-company-kind
  -- account of the linked company; absence of a row changes nothing (see header). The dedicated GUCs admit
  -- exactly those two rows through platform_client_account_scope_status_read; they are cleared right after.
  PERFORM set_config('app.account_status_coproperty_id', p_coproperty_id::text, true);
  PERFORM set_config('app.account_status_management_company_id', v_management_company::text, true);
  IF EXISTS (
    SELECT 1 FROM public.platform_client_account a
    WHERE a.status IN ('suspended', 'closing', 'closed')
      AND (
        (a.kind = 'coproperty' AND a.ref_id = p_coproperty_id)
        OR (a.kind = 'management_company' AND a.ref_id = v_management_company)
      )
  ) THEN
    PERFORM set_config('app.account_status_coproperty_id', '', true);
    PERFORM set_config('app.account_status_management_company_id', '', true);
    PERFORM set_config('app.user_id', '', true);
    PERFORM set_config('app.coproperty_id', '', true);
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;
  PERFORM set_config('app.account_status_coproperty_id', '', true);
  PERFORM set_config('app.account_status_management_company_id', '', true);

  PERFORM set_config('app.management_company_id', v_management_company::text, true);

  RETURN QUERY SELECT v_user, p_coproperty_id, v_management_company, v_roles;
END;
$$;

REVOKE ALL ON FUNCTION public.app_enter_tenant_scope(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_enter_tenant_scope(text, uuid) TO gestiaph_app;

CREATE OR REPLACE FUNCTION public.app_platform_account_status(p_coproperty_id uuid, p_management_company_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_status text;
BEGIN
  PERFORM set_config('app.account_status_coproperty_id', coalesce(p_coproperty_id::text, ''), true);
  PERFORM set_config('app.account_status_management_company_id', coalesce(p_management_company_id::text, ''), true);
  -- A coproperty can be backed by both kinds of account at once, and app_enter_tenant_scope refuses
  -- when either is suspended/closing/closed. The status read must agree with that refusal, so a blocked
  -- account wins over the other kind's status; between two unblocked (or two blocked) rows the
  -- coproperty-kind account is the one reported.
  SELECT a.status INTO v_status
  FROM public.platform_client_account a
  WHERE (a.kind = 'coproperty' AND a.ref_id = p_coproperty_id)
     OR (a.kind = 'management_company' AND a.ref_id = p_management_company_id)
  ORDER BY (a.status IN ('suspended', 'closing', 'closed')) DESC, (a.kind = 'coproperty') DESC
  LIMIT 1;
  PERFORM set_config('app.account_status_coproperty_id', '', true);
  PERFORM set_config('app.account_status_management_company_id', '', true);
  RETURN v_status;
END;
$$;

REVOKE ALL ON FUNCTION public.app_platform_account_status(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_platform_account_status(uuid, uuid) TO gestiaph_app;

CREATE OR REPLACE FUNCTION public.app_expire_pending_invitations(p_coproperty_id uuid, p_management_company_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_count integer;
BEGIN
  -- The offboarding GUC admits this company's invitations across copropeties through
  -- membership_invitation_offboarding_update; a single coproperty rides the tenant isolation policy.
  PERFORM set_config('app.offboard_management_company_id', coalesce(p_management_company_id::text, ''), true);
  IF p_coproperty_id IS NOT NULL THEN
    PERFORM set_config('app.coproperty_id', p_coproperty_id::text, true);
  END IF;
  UPDATE public.membership_invitation
  SET status = 'expired'
  WHERE status = 'pending'
    AND (
      (p_coproperty_id IS NOT NULL AND coproperty_id = p_coproperty_id)
      OR (p_management_company_id IS NOT NULL AND management_company_id = p_management_company_id)
    );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  PERFORM set_config('app.offboard_management_company_id', '', true);
  IF p_coproperty_id IS NOT NULL THEN
    PERFORM set_config('app.coproperty_id', '', true);
  END IF;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.app_expire_pending_invitations(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.app_expire_pending_invitations(uuid, uuid) TO gestiaph_app;
