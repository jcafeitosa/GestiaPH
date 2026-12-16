CREATE TABLE "ai_kill_global_lock" (
	"scope" text PRIMARY KEY NOT NULL,
	CONSTRAINT "ai_kill_global_lock_singleton" CHECK ("ai_kill_global_lock"."scope" = 'global')
);--> statement-breakpoint
-- #286: the global AI kill-switch lock was a pg_advisory key, visible in pg_locks to every role. This singleton row
-- replaces it. The row is owned by gestiaph_owner; PUBLIC and the app roles get no privilege on the table, so a
-- tenant session can neither read nor lock it. Access is through lock_ai_kill_global below (SECURITY DEFINER).
INSERT INTO "ai_kill_global_lock" ("scope") VALUES ('global') ON CONFLICT DO NOTHING;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM gestiaph_app;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM gestiaph_api;--> statement-breakpoint
-- p_exclusive = true takes FOR UPDATE (engage/release of the global switch); false takes FOR SHARE (every AI guard).
-- Shared holders run together; an exclusive locker waits for them, and they wait for it. lock_timeout bounds the wait,
-- so a stuck holder cannot stall tenant sessions indefinitely (same bound as the tenant lock of 0091).
CREATE OR REPLACE FUNCTION "public"."lock_ai_kill_global"(p_exclusive boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
SET lock_timeout = '3s'
AS $$
BEGIN
  IF p_exclusive THEN
    PERFORM 1 FROM public.ai_kill_global_lock WHERE scope = 'global' FOR UPDATE;
  ELSE
    PERFORM 1 FROM public.ai_kill_global_lock WHERE scope = 'global' FOR SHARE;
  END IF;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."lock_ai_kill_global"(boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_ai_kill_global"(boolean) TO gestiaph_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_ai_kill_global"(boolean) TO gestiaph_api;
