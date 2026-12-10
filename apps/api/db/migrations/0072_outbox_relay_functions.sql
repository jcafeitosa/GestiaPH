-- 0072 outbox relay functions (ADR-024, ADR-020 section 3). Design "Proposta A": no new role, no BYPASSRLS, no
-- global credential, no cross-tenant policy for gestiaph_app.
--
-- The relay runs as gestiaph_app. It needs two things the RLS policies do not give it:
--   1. the list of coproperties with unpublished events (cross-tenant read, but ids only);
--   2. a per-tenant mark of published_at (one tenant's events only).
-- Both are SECURITY DEFINER functions that run as the table owner. gestiaph_app gets EXECUTE and nothing else.
--
-- OWNER REQUIRED: the functions and the policy below are created by the migration role (current_user). In CI and
-- production that is gestiaph_owner, a NOSUPERUSER NOBYPASSRLS login (infra/postgres/sql/owner-bootstrap.sql). Nothing
-- here names that role: the owner policy is created TO current_user. Do not run this migration as a superuser or as a
-- BYPASSRLS role: the owner would then ignore the policies this migration relies on.
--
-- HOW THE LIST SEES ROWS OF ALL TENANTS WITHOUT BYPASSRLS: event_store is FORCE ROW LEVEL SECURITY (0020), so the owner
-- is subject to event_store_tenant_isolation. With no app.coproperty_id the owner would see no row at all. The narrowest
-- way to let the list read is one permissive SELECT policy for the owner only, admitting unpublished rows only while the
-- list function has set app.outbox_relay_list = 'on' for its own transaction. The policy is TO the owner, not TO public,
-- so gestiaph_app never matches it, even if it sets the GUC itself. The list returns coproperty_id only, so the policy
-- exposes no payload. This is the only policy added for the owner. Owner-connection code outside these functions can
-- set the GUC by hand and read unpublished rows of every tenant; that is the same trust as the owner already has (DDL).
--
-- The mark function does not use that policy. It requires app.coproperty_id to equal p_coproperty_id, so the ordinary
-- tenant policy limits its UPDATE to that tenant (defence in depth on top of the explicit check).

-- The tenant policy must fail closed on a reused pooled connection: after a transaction-local set_config a custom GUC
-- reads back as '', and ''::uuid raises. schema.ts already uses nullif(...); this aligns the database with it.
ALTER POLICY "event_store_tenant_isolation" ON "event_store" TO public
  USING ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Owner-only read policy for the list function. Created dynamically TO current_user so the migration does not name the owner.
DO $$
BEGIN
  EXECUTE 'DROP POLICY IF EXISTS "event_store_outbox_relay_list" ON "public"."event_store"';
  EXECUTE format(
    'CREATE POLICY %I ON "public"."event_store" AS PERMISSIVE FOR SELECT TO %I USING ("published_at" IS NULL AND current_setting(%L, true) = %L)',
    'event_store_outbox_relay_list',
    current_user,
    'app.outbox_relay_list',
    'on'
  );
END $$;--> statement-breakpoint
-- Lists the coproperties that have at least one unpublished event, oldest pending event first. Returns ids only.
-- p_limit is clamped to [1, 500]. A NULL p_limit is treated as 1.
CREATE OR REPLACE FUNCTION "public"."outbox_list_tenants_with_pending"(p_limit integer)
RETURNS SETOF uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_limit integer := least(greatest(coalesce(p_limit, 1), 1), 500);
BEGIN
  PERFORM set_config('app.outbox_relay_list', 'on', true);
  RETURN QUERY
    SELECT e.coproperty_id
      FROM public.event_store AS e
     WHERE e.published_at IS NULL
     GROUP BY e.coproperty_id
     ORDER BY min(e.seq)
     LIMIT v_limit;
  PERFORM set_config('app.outbox_relay_list', '', true);
END;
$$;--> statement-breakpoint
-- Marks the given events of one tenant as published. Fails closed unless the transaction runs in that tenant's context.
-- Returns the number of rows updated (already-published and foreign seqs are not counted, so a repeat call returns 0).
CREATE OR REPLACE FUNCTION "public"."outbox_mark_published"(p_coproperty_id uuid, p_seqs bigint[])
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_ctx uuid := nullif(current_setting('app.coproperty_id', true), '')::uuid;
  v_count integer;
BEGIN
  IF v_ctx IS NULL OR p_coproperty_id IS DISTINCT FROM v_ctx THEN
    RAISE EXCEPTION 'outbox_mark_published: tenant context missing or different from p_coproperty_id'
      USING ERRCODE = '42501';
  END IF;
  UPDATE public.event_store AS e
     SET published_at = now()
   WHERE e.seq = ANY(p_seqs)
     AND e.coproperty_id = p_coproperty_id
     AND e.published_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."outbox_list_tenants_with_pending"(integer) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."outbox_mark_published"(uuid, bigint[]) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."outbox_list_tenants_with_pending"(integer) TO gestiaph_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."outbox_mark_published"(uuid, bigint[]) TO gestiaph_app;
