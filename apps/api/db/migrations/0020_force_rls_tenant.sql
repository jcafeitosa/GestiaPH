-- G-TENANT: FORCE ROW LEVEL SECURITY on every table with coproperty_id.
-- Without FORCE the table owner bypasses RLS, so a statement on the owner connection outside a tenant transaction
-- would read or write any coproperty. With FORCE the owner is subject to the same policies as gestiaph_app.
-- Owner-connection code that touches these tables must set app.coproperty_id first (rls.ts enterOwnerTenantScope):
-- seeds and dev/test resets. Migrations (DDL) are not affected: FORCE does not change what the owner may alter.
ALTER TABLE "access_audit_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_vote" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coefficient_value" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coefficient_version" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "common_area" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "coproperty_management" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "event_store" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "membership_invitation" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "obligation" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "parcel" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "person" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pqrs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservation" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sac_ticket" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "security_incident" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "unit" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "unit_membership" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "visitor_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "work_task" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
-- membership_invitation_by_token runs as the owner, so under FORCE the tenant policy hides every row (the token is
-- looked up before the coproperty is known). The function sets app.invitation_token_hash for its own lookup, and this
-- policy admits only the row whose token_hash equals it. Any other statement sees nothing without a tenant scope.
CREATE POLICY "membership_invitation_token_lookup" ON "membership_invitation" AS PERMISSIVE FOR SELECT TO public USING ("membership_invitation"."token_hash" = nullif(current_setting('app.invitation_token_hash', true), ''));--> statement-breakpoint
CREATE OR REPLACE FUNCTION "membership_invitation_by_token"(p_token_hash text)
RETURNS SETOF "membership_invitation"
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.invitation_token_hash', p_token_hash, true);
  RETURN QUERY SELECT * FROM membership_invitation WHERE token_hash = p_token_hash;
END;
$$;
--> statement-breakpoint
-- The migration owner runs SET LOCAL ROLE gestiaph_app on every tenant transaction. A non-superuser owner needs membership
-- for that (a superuser has it implicitly). Idempotent; the grant is the owner's own role.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_auth_members m
      JOIN pg_roles r ON r.oid = m.roleid
      JOIN pg_roles u ON u.oid = m.member
     WHERE r.rolname = 'gestiaph_app' AND u.rolname = current_user
  ) THEN
    EXECUTE format('GRANT gestiaph_app TO %I', current_user);
  END IF;
END $$;
