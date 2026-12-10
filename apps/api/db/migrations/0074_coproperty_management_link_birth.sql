DROP POLICY "coproperty_management_company_write" ON "coproperty_management" CASCADE;--> statement-breakpoint
-- INSERT: no grant for gestiaph_app (REVOKE below), so no app session can create a link, whatever its GUCs say. A GUC
-- check cannot tell a management-company staff member inside coproperty X from the coproperty itself (both carry
-- app.coproperty_id = X). The only writer is the owner connection (platform operator, enterOwnerTenantScope). The
-- invitation-acceptance flow (SECURITY DEFINER accept function + invitation table) is a follow-up.
-- The policy is for gestiaph_owner only, because under FORCE RLS the owner is subject to policies too. For any other
-- role, default deny applies.
CREATE POLICY "coproperty_management_owner_insert" ON "coproperty_management" AS PERMISSIVE FOR INSERT TO "gestiaph_owner" WITH CHECK ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_company_update" ON "coproperty_management" AS PERMISSIVE FOR UPDATE TO public USING ("coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid) WITH CHECK ("coproperty_management"."management_company_id" = nullif(current_setting('app.management_company_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "coproperty_management_coproperty_update" ON "coproperty_management" AS PERMISSIVE FOR UPDATE TO public USING ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("coproperty_management"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Root tenant tables: FORCE, as every coproperty_id table since 0020. Under FORCE the table owner is subject to the policies
-- too (an unscoped owner statement sees and writes no rows). The owner's scoped writes are in the seeds and test fixtures.
ALTER TABLE "coproperties" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "management_companies" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- A link is terminated, never deleted, and its identity columns never change. The app role gets no INSERT and no DELETE,
-- and UPDATE on status and ended_at only. 0003 granted all four; the owner keeps every privilege as table owner.
REVOKE INSERT, UPDATE, DELETE ON "coproperty_management" FROM gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "ended_at") ON "coproperty_management" TO gestiaph_app;--> statement-breakpoint
-- Status guard (BEFORE UPDATE). Invoker rights: current_user is the role that issued the statement.
--  - TERMINATED is final: once a link is TERMINATED, its status and ended_at cannot change (for every role).
--  - Setting TERMINATED fills ended_at with now() when it is null.
--  - gestiaph_app (both sides: the management company and the coproperty) may only move along:
--      ACTIVE -> SUSPENDED, ACTIVE -> TERMINATED, SUSPENDED -> TERMINATED, PENDING_ONBOARDING -> TERMINATED.
--    So it cannot activate, suspend back, put into TRANSFERRING, or reactivate a link. Only the owner (platform operator)
--    does those. Without a status change, ended_at cannot change either.
--  - The owner may do anything except undo TERMINATED.
CREATE OR REPLACE FUNCTION "coproperty_management_guard"()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'TERMINATED' AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.ended_at IS DISTINCT FROM OLD.ended_at) THEN
    RAISE EXCEPTION 'coproperty_management %: a TERMINATED link is final', OLD.id USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status = 'TERMINATED' AND (NEW.ended_at IS NULL OR current_user NOT IN ('gestiaph_owner')) THEN
    -- Termination time is always server-side for every role but the owner (no backdating).
    NEW.ended_at := now();
  END IF;
  -- Fail closed: every role except the owner (and superusers used in local dev) is restricted,
  -- not only gestiaph_app, so a future role cannot bypass the transition rules.
  IF current_user <> 'gestiaph_owner' AND NOT (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF (OLD.status, NEW.status) NOT IN (
        ('ACTIVE', 'SUSPENDED'),
        ('ACTIVE', 'TERMINATED'),
        ('SUSPENDED', 'TERMINATED'),
        ('PENDING_ONBOARDING', 'TERMINATED')
      ) THEN
        RAISE EXCEPTION 'coproperty_management %: transition % -> % is not allowed for the application role', OLD.id, OLD.status, NEW.status
          USING ERRCODE = 'insufficient_privilege';
      END IF;
    ELSIF NEW.ended_at IS DISTINCT FROM OLD.ended_at THEN
      RAISE EXCEPTION 'coproperty_management %: ended_at changes only with a termination', OLD.id
        USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "coproperty_management_guard" BEFORE UPDATE ON "coproperty_management" FOR EACH ROW EXECUTE FUNCTION "coproperty_management_guard"();
