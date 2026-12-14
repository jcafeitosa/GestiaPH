-- 0135: ADR-036 stage 2 (B') slice, M43 #557. Slot 0135 of the live migration queue.
--
-- Today the tenant identity is a set of GUCs that the application sets with set_config(): any SQL session
-- of gestiaph_app can redefine app.user_id / app.coproperty_id and switch tenant (ADR-036, option A).
-- B' moves the derivation into the database: an opaque session token in, user + coproperty + ACTIVE link
-- out, and only then the GUCs are set.
--
-- This migration adds that primitive: app_enter_session_context(p_session_token, p_coproperty_id)
--   * reads Better Auth's "session" row by token and refuses an expired one (the session table has RLS
--     enabled but not forced, so the owner reads it; it is never exposed to gestiaph_app);
--   * requires the user's membership in that coproperty AND an ACTIVE, not-ended coproperty_management
--     link for the exact (coproperty, management company) pair;
--   * sets app.user_id, app.coproperty_id and app.management_company_id transaction-locally and returns
--     the derived scope. On any failure it clears the GUCs and returns no row (fail closed).
-- The management company is derived from the link, never taken from the caller.
--
-- The validation reads run on tenant tables with FORCE RLS (memberships, coproperty_management), whose
-- policies are TO gestiaph_app and key on app.coproperty_id / app.user_id. The function sets those two
-- GUCs from the token user and the requested coproperty *only* to run the validation, then keeps them
-- only if the membership and the ACTIVE link exist; otherwise it resets all three to ''. The requested
-- coproperty is not trusted: it selects what is validated, and the policies confine every read to it.
--
-- Scope of this slice: apps/api/src/tenant/request-tx.ts uses the function on the tenant request path.
-- The remaining B' step (documented in ADR-036) is revoking EXECUTE on set_config from gestiaph_app and
-- migrating every other setter (guard, owner-write, M43 countersign repository, tests). Until then option A
-- still coexists, on purpose: this migration does not claim B' is complete.
--
-- Rule C (ADR-001): no new policy. The function is SECURITY DEFINER, owned by the migration role
-- (gestiaph_owner), with a fixed search_path and timeouts; EXECUTE is revoked from PUBLIC and granted only
-- to gestiaph_app.

CREATE OR REPLACE FUNCTION app_enter_session_context(p_session_token text, p_coproperty_id uuid)
RETURNS TABLE (user_id text, coproperty_id uuid, management_company_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
SET lock_timeout = '2s'
SET idle_in_transaction_session_timeout = '10s'
AS $$
DECLARE
  v_user_id text;
  v_management_company_id uuid;
BEGIN
  IF p_session_token IS NULL OR p_session_token = '' OR p_coproperty_id IS NULL THEN
    RETURN;
  END IF;

  SELECT s.user_id INTO v_user_id
  FROM public."session" AS s
  WHERE s.token = p_session_token
    AND s.expires_at > now();
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Provisional context for the validation reads only. Both values are validated below before they stay.
  PERFORM set_config('app.user_id', v_user_id, true);
  PERFORM set_config('app.coproperty_id', p_coproperty_id::text, true);
  PERFORM set_config('app.management_company_id', '', true);

  -- The membership's claimed management company is only accepted under an ACTIVE link of the coproperty,
  -- and the returned scope is the link's company (same rule as the guard, migration 0085).
  SELECT cm.management_company_id INTO v_management_company_id
  FROM public.memberships AS m
  JOIN public.coproperty_management AS cm
    ON cm.coproperty_id = m.coproperty_id
   AND cm.management_company_id = m.management_company_id
  WHERE m.user_id = v_user_id
    AND m.coproperty_id = p_coproperty_id
    AND cm.status = 'ACTIVE'
    AND cm.ended_at IS NULL
  LIMIT 1;

  IF v_management_company_id IS NULL THEN
    -- Fail closed: no session or tenant context survives a refused derivation.
    PERFORM set_config('app.user_id', '', true);
    PERFORM set_config('app.coproperty_id', '', true);
    PERFORM set_config('app.management_company_id', '', true);
    RETURN;
  END IF;

  PERFORM set_config('app.management_company_id', v_management_company_id::text, true);

  RETURN QUERY SELECT v_user_id, p_coproperty_id, v_management_company_id;
END;
$$;

REVOKE ALL ON FUNCTION app_enter_session_context(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_enter_session_context(text, uuid) TO gestiaph_app;
