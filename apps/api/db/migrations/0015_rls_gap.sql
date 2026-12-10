-- RLS gap closure: the last public tables without row-level security.
-- better-auth tables (user, session, account, verification) are read and written only by the auth server, which
-- runs on the connection role (db/client, DATABASE_URL), never on gestiaph_app and never inside withTenantContext.
-- Enabling RLS with no policy denies gestiaph_app every row, and the connection role keeps full access because it is
-- the table owner and not forced (no FORCE ROW LEVEL SECURITY). gestiaph_app has no grant on these tables (0000..0014).
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "session" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "account" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "verification" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- jurisdiction_rule is global reference data (no coproperty_id). gestiaph_app reads it (grant in 0003) and has no write
-- grant; the policy makes that read explicit. Writes come only from the owner connection (migrations/seed).
ALTER TABLE "jurisdiction_rule" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "jurisdiction_rule_app_read" ON "jurisdiction_rule" AS PERMISSIVE FOR SELECT TO "gestiaph_app" USING (true);
