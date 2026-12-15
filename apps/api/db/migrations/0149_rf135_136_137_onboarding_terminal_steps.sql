-- RF-135/136/137 (M62 onboarding): terminal run states, wizard steps for payments/fiscal/users/migration, wider tenant observer.
-- Regra C conference (per AGENTS.md, decision #634): this migration creates NO new RLS policy - it only widens CHECK
-- constraints on the platform_onboarding_* tables (policies from 0043 untouched) and replaces the SECURITY DEFINER
-- observer platform_tenant_counts with a counts-only superset (same operator gate, same search_path hardening from
-- 0144, GRANT EXECUTE to gestiaph_app only, REVOKE from PUBLIC). No policy is born here, so none is born TO public.
--
-- #408: a stuck run used to block the account forever (unique partial index on status='running'). Runs now end in
-- 'failed' or 'cancelled' too; cancelling frees the account (it stays 'provisioning') so a fresh run can start.
-- Data created by done steps is NOT deleted by a cancel (no destructive rollback); the audit trail of attempts stays.
ALTER TABLE "platform_onboarding_run" DROP CONSTRAINT "platform_onboarding_run_status_check";--> statement-breakpoint
ALTER TABLE "platform_onboarding_run" ADD CONSTRAINT "platform_onboarding_run_status_check" CHECK ("status" in ('running', 'ready', 'failed', 'cancelled'));--> statement-breakpoint
-- #409: wizard steps for Wompi payments, DIAN fiscal numbering, tenant user invitations and the M31 migration case.
ALTER TABLE "platform_onboarding_step" DROP CONSTRAINT "platform_onboarding_step_code_check";--> statement-breakpoint
ALTER TABLE "platform_onboarding_step" ADD CONSTRAINT "platform_onboarding_step_code_check" CHECK ("step_code" in ('account_linked', 'tenant_created', 'admin_invited', 'units_imported', 'sedes_configured', 'payments_configured', 'fiscal_configured', 'users_invited', 'migration_completed'));--> statement-breakpoint
ALTER TABLE "platform_onboarding_step" DROP CONSTRAINT "platform_onboarding_step_status_check";--> statement-breakpoint
ALTER TABLE "platform_onboarding_step" ADD CONSTRAINT "platform_onboarding_step_status_check" CHECK ("status" in ('pending', 'running', 'done', 'failed', 'cancelled'));--> statement-breakpoint
-- Observer widened: fiscal_numbering_range and memberships counts per coproperty of the shell, still counts only.
DROP FUNCTION IF EXISTS "platform_tenant_counts"(uuid);--> statement-breakpoint
CREATE FUNCTION "platform_tenant_counts"(p_account_id uuid) RETURNS TABLE (units integer, sedes integer, fiscal_ranges integer, active_users integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
  v_user text := current_setting('app.user_id', true);
  v_ref uuid;
  v_prev text := coalesce(current_setting('app.coproperty_id', true), '');
  v_co uuid;
  v_units integer := 0;
  v_sedes integer := 0;
  v_fiscal integer := 0;
  v_users integer := 0;
BEGIN
  IF v_user IS NULL OR v_user = '' OR NOT EXISTS (
    SELECT 1 FROM platform_role_grant g WHERE g.user_id = v_user AND g.role = 'platform_operator'
  ) THEN
    RAISE EXCEPTION 'platform_operator role required' USING ERRCODE = '42501';
  END IF;
  SELECT a.ref_id INTO v_ref FROM platform_client_account a WHERE a.id = p_account_id AND a.kind = 'management_company';
  IF v_ref IS NULL THEN
    RETURN QUERY SELECT 0, 0, 0, 0;
    RETURN;
  END IF;
  FOR v_co IN SELECT c.id FROM coproperties c WHERE c.management_company_id = v_ref ORDER BY c.id LOOP
    v_sedes := v_sedes + 1;
    PERFORM set_config('app.coproperty_id', v_co::text, true);
    SELECT v_units + count(*)::int INTO v_units FROM unit u WHERE u.coproperty_id = v_co;
    SELECT v_fiscal + count(*)::int INTO v_fiscal FROM fiscal_numbering_range f WHERE f.coproperty_id = v_co;
    SELECT v_users + count(*)::int INTO v_users FROM memberships m WHERE m.coproperty_id = v_co;
  END LOOP;
  PERFORM set_config('app.coproperty_id', v_prev, true);
  RETURN QUERY SELECT v_units, v_sedes, v_fiscal, v_users;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "platform_tenant_counts"(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "platform_tenant_counts"(uuid) TO "gestiaph_app";
