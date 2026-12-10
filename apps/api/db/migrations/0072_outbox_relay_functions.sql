-- 0072 outbox relay functions (ADR-024, ADR-020 section 3). Design: no new role, no BYPASSRLS, no global credential,
-- no cross-tenant policy. The relay runs as gestiaph_app and needs two things the RLS policies do not give it:
--   1. the list of coproperties with unpublished events (cross-tenant, ids only);
--   2. a per-tenant mark of published_at (one tenant's events only).
--
-- PENDING LIST. Table event_store_pending_tenant holds one row per coproperty that has at least one unpublished event.
-- Columns: coproperty_id (primary key, FK to coproperties) and pending_seq (identity, the ordering key). No timestamps.
-- pending_seq is assigned when the tenant is added; a tenant removed and listed again goes to the back of the queue.
-- Triggers on event_store keep it in step:
--   - AFTER INSERT ... WHEN published_at IS NULL: adds the tenant (no-op if already listed).
--   - AFTER UPDATE OF published_at ... WHEN published_at IS NOT NULL: removes the tenant when, inside the marking
--     transaction's own tenant context, no unpublished event of that tenant remains.
-- The list function outbox_list_tenants_with_pending reads this table: ids only, in pending_seq order, no GUC, no policy.
--
-- NO ROW-LEVEL SECURITY on event_store_pending_tenant (deliberate; see rls-inventory.test.ts NO_RLS_TENANT_TABLES). It
-- holds only tenant ids. With FORCE RLS the list would need a cross-tenant policy for the owner, which is the design
-- rejected by CTO/CEO. gestiaph_app gets SELECT only; INSERT, UPDATE and DELETE are done by the trigger function, which
-- runs as the owner (SECURITY DEFINER). The list function is SECURITY INVOKER: it needs no owner privilege, because the
-- app role may already SELECT the table.
--
-- OWNER REQUIRED: the functions, triggers and table below are created by the migration role (current_user). In CI and
-- production that is gestiaph_owner, a NOSUPERUSER NOBYPASSRLS login (infra/postgres/sql/owner-bootstrap.sql). Nothing
-- here names that role. Do not run this migration as a superuser or as a BYPASSRLS role.
--
-- MARK. outbox_mark_published(uuid, bigint[]) is unchanged: it requires app.coproperty_id to equal p_coproperty_id, and
-- its UPDATE is limited by the tenant policy (defence in depth). The trigger above runs in that same tenant context.
--
-- CONCURRENCY (checked by reasoning and by two-session runs, see the test report). Requirement: READ COMMITTED
-- (the PostgreSQL default); the mark trigger raises under any other isolation level, so a snapshot cannot go stale.
--   Lost-pickup race without a lock: an append's event commits after the mark's EXISTS check ran, and the mark deletes
--   the pending row that the append did not re-add (ON CONFLICT DO NOTHING takes no lock). The event then stays
--   unpublished with no pending row. Prevented by a transaction-level advisory lock per tenant, keyed by
--   hashtextextended(<secret salt from event_store_lock_salt> || ':' || coproperty_id):
--   - append takes the SHARED lock before its pending insert (appends of one tenant still run concurrently with each
--     other); the lock is released at commit;
--   - mark takes the EXCLUSIVE lock, then runs its EXISTS and DELETE in a fresh statement (READ COMMITTED takes a new
--     snapshot per statement), so every append that holds the shared lock is committed and visible to the EXISTS;
--   - an append that arrives during a mark waits, then inserts its row after the mark commits.
--   Result: no event can be left unpublished without a pending row. An extra empty row (safe) or a delayed pickup
--   until the next pass is the only possible effect of any other interleaving; a row is never lost.
--
-- BACKFILL. Events that were unpublished before this migration are listed too. The owner cannot read event_store
-- across tenants (FORCE RLS, 0020), and SET LOCAL row_security = off would raise for a FORCE table owned by a
-- NOBYPASSRLS role instead of showing rows. The backfill therefore walks coproperties (not FORCE RLS, so the owner
-- reads every id) and sets app.coproperty_id per tenant, the same way enterOwnerTenantScope does. Runs once, in this
-- migration only.

-- The tenant policy must fail closed on a reused pooled connection: after a transaction-local set_config a custom GUC
-- reads back as '', and ''::uuid raises. schema.ts already uses nullif(...); this aligns the database with it.
ALTER POLICY "event_store_tenant_isolation" ON "event_store" TO public
  USING ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
  WITH CHECK ("event_store"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- One row per coproperty with at least one unpublished event. No RLS by design (see header).
-- pending_seq is a monotonic identity: no timestamp, so the table holds no time data at all.
-- Secret salt for the tenant lock key (CISO condition 1, advisory-lock DoS). One row, readable only by the owner (the
-- SECURITY DEFINER trigger); gestiaph_app and PUBLIC have no privilege, so a tenant session cannot compute another
-- tenant's lock key even though it can call pg_advisory_lock. The key is hashtextextended(salt || ':' || coproperty_id).
-- This replaces revoking pg_advisory_* from PUBLIC, which would break operations/store.ts (createPqrs, createReservation
-- take advisory locks as gestiaph_app). lock_timeout below still bounds any wait.
CREATE TABLE "event_store_lock_salt" (
	"id" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"salt" text DEFAULT (gen_random_uuid()::text || gen_random_uuid()::text) NOT NULL,
	CONSTRAINT "event_store_lock_salt_single_row" CHECK ("id")
);--> statement-breakpoint
INSERT INTO "event_store_lock_salt" ("id") VALUES (true);--> statement-breakpoint
REVOKE ALL ON TABLE "public"."event_store_lock_salt" FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."event_store_lock_salt" FROM gestiaph_app;--> statement-breakpoint
CREATE TABLE "event_store_pending_tenant" (
	"coproperty_id" uuid PRIMARY KEY NOT NULL,
	"pending_seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL
);--> statement-breakpoint
ALTER TABLE "event_store_pending_tenant" ADD CONSTRAINT "event_store_pending_tenant_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."event_store_pending_tenant" FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."event_store_pending_tenant" FROM gestiaph_app;--> statement-breakpoint
GRANT SELECT ON TABLE "public"."event_store_pending_tenant" TO gestiaph_app;--> statement-breakpoint
-- Trigger function for both triggers below. SECURITY DEFINER: the app role has no write privilege on the pending table.
-- lock_timeout (CISO condition, advisory-lock DoS): a wait for the tenant lock gives up after 3 seconds, so a session
-- that holds the lock cannot stall another tenant transaction indefinitely. The failed statement rolls back the append
-- or mark, and the caller retries. search_path ends with pg_temp, so temporary objects are searched last.
-- The AFTER INSERT branch takes the shared tenant lock (see CONCURRENCY). The AFTER UPDATE branch takes the exclusive
-- tenant lock, then removes the tenant only if the EXISTS (run as the owner under FORCE RLS, so it sees the marking
-- transaction's tenant rows only) finds no unpublished event of that tenant. An unpublished event the marking
-- transaction cannot see is never a reason to delete: the guard below keeps the row whenever the context is not the
-- event's own tenant (the safe direction: an extra empty row, never a lost one).
CREATE OR REPLACE FUNCTION "public"."event_store_track_pending"()
RETURNS trigger
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
SET lock_timeout = '3s'
AS $$
DECLARE
  v_key bigint := pg_catalog.hashtextextended((SELECT l.salt FROM public.event_store_lock_salt AS l) || ':' || NEW.coproperty_id::text, 0);
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pg_catalog.pg_advisory_xact_lock_shared(v_key);
    INSERT INTO public.event_store_pending_tenant (coproperty_id)
    VALUES (NEW.coproperty_id)
    ON CONFLICT DO NOTHING;
    RETURN NULL;
  END IF;
  -- UPDATE OF published_at. A non-READ COMMITTED snapshot could predate an append that commits before this statement
  -- takes the lock; refuse instead of deleting on a stale view (the relay then retries on the next pass).
  IF pg_catalog.current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'event_store_track_pending: requires READ COMMITTED isolation'
      USING ERRCODE = '25000';
  END IF;
  IF nullif(pg_catalog.current_setting('app.coproperty_id', true), '')::uuid IS DISTINCT FROM NEW.coproperty_id THEN
    RETURN NULL;
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(v_key);
  DELETE FROM public.event_store_pending_tenant AS p
   WHERE p.coproperty_id = NEW.coproperty_id
     AND NOT EXISTS (
       SELECT 1
         FROM public.event_store AS e
        WHERE e.coproperty_id = NEW.coproperty_id
          AND e.published_at IS NULL
     );
  RETURN NULL;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."event_store_track_pending"() FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."event_store_track_pending"() FROM gestiaph_app;--> statement-breakpoint
CREATE TRIGGER "event_store_track_pending_insert" AFTER INSERT ON "public"."event_store"
  FOR EACH ROW WHEN (NEW.published_at IS NULL)
  EXECUTE FUNCTION "public"."event_store_track_pending"();--> statement-breakpoint
CREATE TRIGGER "event_store_track_pending_mark" AFTER UPDATE OF "published_at" ON "public"."event_store"
  FOR EACH ROW WHEN (NEW.published_at IS NOT NULL)
  EXECUTE FUNCTION "public"."event_store_track_pending"();--> statement-breakpoint
-- Lists the coproperties that have at least one pending (unpublished) event, in pending_seq order (the tenant that
-- became pending first is listed first). Ids only.
-- SECURITY INVOKER on purpose: the table is readable by gestiaph_app and has no RLS, so no owner privilege is needed.
-- p_limit is clamped to [1, 500]. A NULL p_limit is treated as 1.
CREATE OR REPLACE FUNCTION "public"."outbox_list_tenants_with_pending"(p_limit integer)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT p.coproperty_id
    FROM public.event_store_pending_tenant AS p
   ORDER BY p.pending_seq
   LIMIT least(greatest(coalesce(p_limit, 1), 1), 500);
$$;--> statement-breakpoint
-- Marks the given events of one tenant as published. Fails closed unless the transaction runs in that tenant's context.
-- Returns the number of rows updated (already-published and foreign seqs are not counted, so a repeat call returns 0).
CREATE OR REPLACE FUNCTION "public"."outbox_mark_published"(p_coproperty_id uuid, p_seqs bigint[])
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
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
GRANT EXECUTE ON FUNCTION "public"."outbox_mark_published"(uuid, bigint[]) TO gestiaph_app;--> statement-breakpoint
-- Backfill (one-off). Walks every coproperty as the owner (coproperties is not FORCE RLS), sets the tenant context per
-- iteration, and records the first unpublished seq of each tenant that has one. The rows are then inserted in that seq
-- order, so tenants that were already pending keep oldest-first order in pending_seq. Runs after the triggers exist, so
-- an append made while this runs is covered by the trigger instead (ON CONFLICT DO NOTHING).
DO $$
DECLARE
  v_tenant uuid;
BEGIN
  CREATE TEMP TABLE pg_temp.outbox_backfill (
    coproperty_id uuid NOT NULL,
    first_seq bigint NOT NULL
  );
  FOR v_tenant IN SELECT c.id FROM public.coproperties AS c LOOP
    PERFORM set_config('app.coproperty_id', v_tenant::text, true);
    INSERT INTO pg_temp.outbox_backfill (coproperty_id, first_seq)
    SELECT e.coproperty_id, min(e.seq)
      FROM public.event_store AS e
     WHERE e.published_at IS NULL
     GROUP BY e.coproperty_id;
  END LOOP;
  PERFORM set_config('app.coproperty_id', '', true);
  INSERT INTO public.event_store_pending_tenant (coproperty_id)
  SELECT b.coproperty_id
    FROM pg_temp.outbox_backfill AS b
   ORDER BY b.first_seq
  ON CONFLICT DO NOTHING;
  DROP TABLE pg_temp.outbox_backfill;
END $$;
