-- The migration owner runs SET LOCAL ROLE gestiaph_app on every tenant transaction. A non-superuser owner needs a
-- membership with SET for that (a superuser has it implicitly). CREATE ROLE in 0001 gives the creator a membership
-- without SET (set_option = false), so this grant must upgrade it: WITH SET TRUE applies to an existing membership.
-- Idempotent: re-running it re-asserts the same membership. The grant is the owner's own role.
DO $$ BEGIN
  EXECUTE format('GRANT gestiaph_app TO %I WITH INHERIT TRUE, SET TRUE', current_user);
END $$;
