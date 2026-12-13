-- M42 slice 2 (migration 0118; slice 1 is 0117 above it, identity #807 took 0116). Platform usage aggregates
-- for GET /v1/gaos/admin/usage.

--
-- Rule C rationale (exception, no policy change): gestiaph_platform must NOT gain row-level read of gaos_ai_runs, so
-- this migration adds no policy and does not touch FORCE RLS. A plain SECURITY DEFINER scan would still see zero
-- rows, because FORCE ROW LEVEL SECURITY subjects even the table owner and the owner has no policy of its own.
-- PostgreSQL also forbids SET ROLE inside a SECURITY DEFINER function. Neither is needed: gestiaph_owner holds
-- gestiaph_app WITH INHERIT TRUE (owner-bootstrap.sql), so the app tenant policies already apply to owner
-- sessions, exactly as withTenantContext relies on. This definer function (owned by gestiaph_owner) therefore
-- aggregates tenant by tenant under each coproperty GUC without switching role, listing tenants through the
-- existing platform-operator read policy on coproperties (app.user_id is set by the platform guard). The
-- platform role can only EXECUTE it
-- and receives ONLY aggregate counts and cost sums over all run statuses: no coproperty, agent, run or user id and
-- no row data. search_path is locked to pg_catalog, public. VOLATILE (not STABLE) because the body sets the
-- tenant GUC per tenant in the loop.

CREATE OR REPLACE FUNCTION "gaos_platform_usage"(p_period_start timestamptz, p_period_end timestamptz)
RETURNS TABLE ("total_runs" bigint, "total_cost_micro_usd" bigint, "runs_by_status" jsonb, "runs_by_module" jsonb)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  tenant_id uuid;
  st record;
  md record;
  statuses jsonb := '{}'::jsonb;
  modules jsonb := '{}'::jsonb;
  cur jsonb;
BEGIN
  FOR tenant_id IN SELECT id FROM coproperties LOOP
    PERFORM set_config('app.coproperty_id', tenant_id::text, true);
    FOR st IN
      SELECT status, count(*)::bigint AS runs, coalesce(sum(cost_micro_usd), 0)::bigint AS cost
      FROM gaos_ai_runs WHERE created_at >= p_period_start AND p_period_end > created_at GROUP BY status
    LOOP
      cur := statuses -> st.status;
      IF cur IS NULL THEN
        statuses := statuses || jsonb_build_object(st.status, jsonb_build_object('runs', st.runs, 'cost_micro_usd', st.cost));
      ELSE
        statuses := statuses || jsonb_build_object(st.status, jsonb_build_object('runs', (cur->>'runs')::bigint + st.runs, 'cost_micro_usd', (cur->>'cost_micro_usd')::bigint + st.cost));
      END IF;
    END LOOP;
    FOR md IN
      SELECT module_code, count(*)::bigint AS runs, coalesce(sum(cost_micro_usd), 0)::bigint AS cost
      FROM gaos_ai_runs WHERE created_at >= p_period_start AND p_period_end > created_at GROUP BY module_code
    LOOP
      cur := modules -> md.module_code;
      IF cur IS NULL THEN
        modules := modules || jsonb_build_object(md.module_code, jsonb_build_object('runs', md.runs, 'cost_micro_usd', md.cost));
      ELSE
        modules := modules || jsonb_build_object(md.module_code, jsonb_build_object('runs', (cur->>'runs')::bigint + md.runs, 'cost_micro_usd', (cur->>'cost_micro_usd')::bigint + md.cost));
      END IF;
    END LOOP;
  END LOOP;
  RETURN QUERY
  WITH s AS (
    SELECT coalesce(jsonb_agg(e.value || jsonb_build_object('status', e.key) ORDER BY e.key), '[]'::jsonb) AS j FROM jsonb_each(statuses) e
  ),
  m AS (
    SELECT coalesce(jsonb_agg(e.value || jsonb_build_object('module_code', e.key) ORDER BY e.key), '[]'::jsonb) AS j FROM jsonb_each(modules) e
  ),
  t AS (
    SELECT coalesce(sum((e.value->>'runs')::bigint), 0)::bigint AS n, coalesce(sum((e.value->>'cost_micro_usd')::bigint), 0)::bigint AS c FROM jsonb_each(statuses) e
  )
  SELECT t.n, t.c, s.j, m.j FROM t, s, m;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION "gaos_platform_usage"(timestamptz, timestamptz) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "gaos_platform_usage"(timestamptz, timestamptz) TO "gestiaph_platform";
