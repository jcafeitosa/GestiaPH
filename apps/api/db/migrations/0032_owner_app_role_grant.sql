-- The migration owner runs SET LOCAL ROLE gestiaph_app on every tenant transaction. It needs a membership in
-- gestiaph_app with SET. infra/postgres/sql/owner-bootstrap.sql grants it before any migration runs. This migration
-- is the safety net for a database where that grant is missing: it grants only when the owner has no SET membership,
-- and it fails loudly if the owner cannot grant (no ADMIN option), which means a superuser must run the bootstrap.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_auth_members m
      JOIN pg_roles r ON r.oid = m.roleid
      JOIN pg_roles u ON u.oid = m.member
     WHERE r.rolname = 'gestiaph_app' AND u.rolname = current_user AND m.set_option
  ) THEN
    EXECUTE format('GRANT gestiaph_app TO %I WITH INHERIT TRUE, SET TRUE', current_user);
  END IF;
END $$;
