-- 0137: tenant scope derived in the database from the opaque session token (ADR-036 stage 2, option B', slice).
--
-- The gap (G-TENANT, M43 RN-2/§8): the policies read app.user_id and app.coproperty_id, but the application sets
-- them from JavaScript, so any SQL session of gestiaph_app can choose them with set_config. Option B' moves the
-- derivation into a SECURITY DEFINER function owned by the migration role (gestiaph_owner in CI and production, a
-- NOSUPERUSER NOBYPASSRLS login): the caller hands over the opaque Better Auth session token and the coproperty
-- header, and the function itself finds the user, the membership and the ACTIVE coproperty_management link, then
-- sets the three GUCs. No parameter names a user id, so the caller cannot choose the identity.
--
-- Slice boundary (documented in ADR-036 and M43 §9): the app role keeps EXECUTE on set_config for now, because the
-- remaining GUCs (vendor invitation token hash, edge pairing hashes) and the M43 opener lock still set their own
-- keys. Revoking it is the go-live step of B', after those callers move to their own definer functions. This function
-- is the derivation half: it is what the request path uses for tenant identity.
--
-- Refusals are one message, tenant_scope_denied, with SQLSTATE 28000: unknown token, expired token, no membership and
-- no ACTIVE link answer the same way, so the function is not a token or membership oracle. On refusal the GUCs it had
-- set are cleared before the raise (and the raise aborts the caller's transaction anyway).
--
-- Rule C: no policy is created here. The function runs as the owner; the tables it reads keep their existing
-- gestiaph_app policies.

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
  -- Shape only: the token is never echoed or logged. The length cap bounds the work of a hostile input.
  IF p_session_token IS NULL OR p_session_token = '' OR length(p_session_token) > 512 OR p_coproperty_id IS NULL THEN
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  -- Opaque token -> user. Better Auth stores the raw token in "session" and writes UTC into the timestamp column.
  SELECT s.user_id, s.expires_at INTO v_user, v_expires
  FROM public."session" s
  WHERE s.token = p_session_token;

  IF v_user IS NULL OR v_expires <= (now() AT TIME ZONE 'UTC') THEN
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  -- Set the user id first: memberships_self_select admits the caller's own rows under RLS (FORCE applies to the
  -- owner too, and the policy applies to it through its gestiaph_app membership).
  PERFORM set_config('app.user_id', v_user, true);

  SELECT m.management_company_id, m.roles INTO v_management_company, v_roles
  FROM public.memberships m
  WHERE m.user_id = v_user AND m.coproperty_id = p_coproperty_id;

  IF v_management_company IS NULL THEN
    PERFORM set_config('app.user_id', '', true);
    RAISE EXCEPTION 'tenant_scope_denied' USING ERRCODE = '28000';
  END IF;

  -- The coproperty scope lets coproperty_management_tenant_read answer; the link is the same check the guard does
  -- in JavaScript today (0085, P0): the membership's claim is valid only while the link is ACTIVE and not ended.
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

  PERFORM set_config('app.management_company_id', v_management_company::text, true);

  RETURN QUERY SELECT v_user, p_coproperty_id, v_management_company, v_roles;
END;
$$;

REVOKE ALL ON FUNCTION public.app_enter_tenant_scope(text, uuid) FROM PUBLIC;
-- Only the RLS role calls it, after SET LOCAL ROLE gestiaph_app: the API login keeps no direct function privilege
-- (app-login-role.test.ts). The function itself runs as its owner.
GRANT EXECUTE ON FUNCTION public.app_enter_tenant_scope(text, uuid) TO gestiaph_app;
