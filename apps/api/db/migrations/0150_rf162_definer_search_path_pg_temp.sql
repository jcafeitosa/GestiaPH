-- RF-162 (#434) follow-up, queue slot 0150 after 0149: migration 0148 re-created
-- app_enter_tenant_scope (0137 shape) with SET search_path = pg_catalog, public and added the
-- app_platform_account_status and app_expire_pending_invitations definers with the same path,
-- undoing the 0144 hardening (pg_temp last) for those three functions. A caller's temporary
-- schema must never shadow public/pg_catalog objects inside a SECURITY DEFINER, so all three
-- pin pg_temp last again. No new policy (Rule C unaffected): only ALTER FUNCTION ... SET, which
-- preserves any other proconfig entries.
ALTER FUNCTION "app_enter_tenant_scope"(text, uuid) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "app_platform_account_status"(uuid, uuid) SET search_path = pg_catalog, public, pg_temp;--> statement-breakpoint
ALTER FUNCTION "app_expire_pending_invitations"(uuid, uuid) SET search_path = pg_catalog, public, pg_temp;
