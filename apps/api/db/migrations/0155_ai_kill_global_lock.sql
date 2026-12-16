CREATE TABLE "ai_kill_global_lock" (
	"scope" text PRIMARY KEY NOT NULL,
	CONSTRAINT "ai_kill_global_lock_singleton" CHECK ("ai_kill_global_lock"."scope" = 'global')
);--> statement-breakpoint
CREATE TABLE "rate_limit_lock_bucket" (
	"bucket" integer PRIMARY KEY NOT NULL,
	CONSTRAINT "rate_limit_lock_bucket_range" CHECK ("rate_limit_lock_bucket"."bucket" >= 0 AND "rate_limit_lock_bucket"."bucket" < 1024)
);--> statement-breakpoint
-- #286: two advisory-lock keys were visible in pg_locks to every role. Both are replaced by owner-only rows (no privilege
-- for PUBLIC or the app roles) that are locked only through SECURITY DEFINER functions below.
-- 1. AI kill switch (global): one fixed row. Guards take it shared; engage takes it exclusive.
INSERT INTO "ai_kill_global_lock" ("scope") VALUES ('global') ON CONFLICT DO NOTHING;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM gestiaph_app;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM gestiaph_api;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."ai_kill_global_lock" FROM gestiaph_auth;--> statement-breakpoint
-- p_exclusive = true takes FOR UPDATE (engage/release of the global switch); false takes FOR SHARE (every AI guard).
-- lock_timeout bounds a waiter, so a stuck holder cannot stall tenant sessions indefinitely (same bound as 0091).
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
  -- Fail closed: a missing singleton row would make the lock a silent no-op.
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ai_kill_global_lock_missing' USING ERRCODE = 'P0002';
  END IF;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."lock_ai_kill_global"(boolean) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_ai_kill_global"(boolean) TO gestiaph_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_ai_kill_global"(boolean) TO gestiaph_api;--> statement-breakpoint
-- 2. Public quota (rate_limit, auth domain): 1024 fixed buckets. The app hashes each key to a bucket (sha256, mod 1024)
-- and locks that bucket here. Two keys sharing a bucket serialize (harmless, rare); no key or hash ever reaches pg_locks,
-- and the table never grows, so no purge is needed. gestiaph_auth runs the quota (authDb), so it gets EXECUTE.
INSERT INTO "rate_limit_lock_bucket" ("bucket") SELECT generate_series(0, 1023) ON CONFLICT DO NOTHING;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."rate_limit_lock_bucket" FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."rate_limit_lock_bucket" FROM gestiaph_app;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."rate_limit_lock_bucket" FROM gestiaph_api;--> statement-breakpoint
REVOKE ALL ON TABLE "public"."rate_limit_lock_bucket" FROM gestiaph_auth;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "public"."lock_rate_limit_bucket"(p_bucket integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
SET lock_timeout = '3s'
AS $$
BEGIN
  IF p_bucket IS NULL OR p_bucket < 0 OR p_bucket >= 1024 THEN
    RAISE EXCEPTION 'rate_limit_bucket_out_of_range' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.rate_limit_lock_bucket WHERE bucket = p_bucket FOR UPDATE;
  -- Fail closed: a missing bucket row would make the lock a silent no-op (the quota then refuses the request).
  IF NOT FOUND THEN
    RAISE EXCEPTION 'rate_limit_bucket_missing' USING ERRCODE = 'P0002';
  END IF;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."lock_rate_limit_bucket"(integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_rate_limit_bucket"(integer) TO gestiaph_auth;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_rate_limit_bucket"(integer) TO gestiaph_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."lock_rate_limit_bucket"(integer) TO gestiaph_api;
