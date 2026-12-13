-- Auth pool (role gestiaph_auth): the Better Auth drizzle adapter (apps/api/src/auth/auth.ts) and the platform
-- guard's dev-auth identity read (apps/api/src/modules/platform/guard.ts) run as this role.
-- RLS is enabled on user, session, account and verification (0015) with no policy, so each command on them needs
-- a policy TO gestiaph_auth. two_factor (0019) and rate_limit (0028, 0092) have no RLS: column grants only.
-- SELECT and INSERT are granted per column (the Drizzle schema in apps/api/src/db/auth-schema.ts).
-- UPDATE is granted per column to the fields the Better Auth flows write (user, account, session, two_factor).
-- session.user_id and account.user_id reference user(id) ON DELETE cascade: the INSERT policies on session and
-- account use WITH CHECK (true) and rely on that foreign key to reject an unknown user_id.
-- Covered by apps/api/src/auth/identity-e2e.test.ts: gestiaph_api and gestiaph_app get 42501 on the auth tables
-- (test.each); gestiaph_auth gets 42501 on tenant tables and on UPDATE of session.user_id and account.user_id.
-- Covered by apps/api/src/modules/platform/guard-dev-auth.test.ts: the dev-auth identity read runs as gestiaph_auth.
-- Covered by apps/api/src/auth/recovery-mfa.test.ts: the two_factor row count drops to 0 after /two-factor/disable.
-- Covered by apps/api/src/auth/rate-limit.test.ts ("an expired window prunes stale rate_limit rows"): rate_limit DELETE.
-- verification DELETE: covered by recovery-mfa.test.ts ("password reset consumes its verification row": one row before the
-- reset, none after; without the grant the consume fails with 42501). No UPDATE grant: no enabled flow writes verification
-- (updateVerificationByIdentifier is only called by email-otp and phone-number).
-- user.name, user.email and user.image: SELECT and INSERT are granted, UPDATE is not. A Better Auth /update-user
-- that writes them is expected to return 42501 (not tested).
-- Requires role gestiaph_auth from infra/postgres/sql/owner-bootstrap.sql, run before migrations. It is created NOLOGIN;
-- LOGIN needs auth_password at bootstrap.

CREATE POLICY "user_auth_select" ON "user" FOR SELECT TO "gestiaph_auth" USING (true);
--> statement-breakpoint
CREATE POLICY "user_auth_insert" ON "user" FOR INSERT TO "gestiaph_auth" WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY "user_auth_update" ON "user" FOR UPDATE TO "gestiaph_auth" USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ("id", "name", "email", "email_verified", "image", "two_factor_enabled", "created_at", "updated_at") ON "user" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "name", "email", "email_verified", "image", "two_factor_enabled", "created_at", "updated_at") ON "user" TO "gestiaph_auth";
--> statement-breakpoint
GRANT UPDATE ("email_verified", "two_factor_enabled", "updated_at") ON "user" TO "gestiaph_auth";
--> statement-breakpoint
CREATE POLICY "session_auth_select" ON "session" FOR SELECT TO "gestiaph_auth" USING (true);
--> statement-breakpoint
CREATE POLICY "session_auth_insert" ON "session" FOR INSERT TO "gestiaph_auth" WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY "session_auth_update" ON "session" FOR UPDATE TO "gestiaph_auth" USING (true) WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY "session_auth_delete" ON "session" FOR DELETE TO "gestiaph_auth" USING (true);
--> statement-breakpoint
GRANT SELECT ("id", "expires_at", "token", "created_at", "updated_at", "ip_address", "user_agent", "user_id") ON "session" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "expires_at", "token", "created_at", "updated_at", "ip_address", "user_agent", "user_id") ON "session" TO "gestiaph_auth";
--> statement-breakpoint
GRANT UPDATE ("expires_at", "updated_at", "ip_address", "user_agent") ON "session" TO "gestiaph_auth";
--> statement-breakpoint
GRANT DELETE ON "session" TO "gestiaph_auth";
--> statement-breakpoint
CREATE POLICY "account_auth_select" ON "account" FOR SELECT TO "gestiaph_auth" USING (true);
--> statement-breakpoint
CREATE POLICY "account_auth_insert" ON "account" FOR INSERT TO "gestiaph_auth" WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY "account_auth_update" ON "account" FOR UPDATE TO "gestiaph_auth" USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ("id", "account_id", "provider_id", "user_id", "access_token", "refresh_token", "id_token", "access_token_expires_at", "refresh_token_expires_at", "scope", "password", "created_at", "updated_at") ON "account" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "account_id", "provider_id", "user_id", "access_token", "refresh_token", "id_token", "access_token_expires_at", "refresh_token_expires_at", "scope", "password", "created_at", "updated_at") ON "account" TO "gestiaph_auth";
--> statement-breakpoint
GRANT UPDATE ("password", "updated_at") ON "account" TO "gestiaph_auth";
--> statement-breakpoint
CREATE POLICY "verification_auth_select" ON "verification" FOR SELECT TO "gestiaph_auth" USING (true);
--> statement-breakpoint
CREATE POLICY "verification_auth_insert" ON "verification" FOR INSERT TO "gestiaph_auth" WITH CHECK (true);
--> statement-breakpoint
CREATE POLICY "verification_auth_delete" ON "verification" FOR DELETE TO "gestiaph_auth" USING (true);
--> statement-breakpoint
GRANT SELECT ("id", "identifier", "value", "expires_at", "created_at", "updated_at") ON "verification" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "identifier", "value", "expires_at", "created_at", "updated_at") ON "verification" TO "gestiaph_auth";
--> statement-breakpoint
GRANT DELETE ON "verification" TO "gestiaph_auth";
--> statement-breakpoint
GRANT SELECT ("id", "secret", "backup_codes", "user_id", "verified", "failed_verification_count", "locked_until") ON "two_factor" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "secret", "backup_codes", "user_id", "verified", "failed_verification_count", "locked_until") ON "two_factor" TO "gestiaph_auth";
--> statement-breakpoint
GRANT UPDATE ("secret", "backup_codes", "verified", "failed_verification_count", "locked_until") ON "two_factor" TO "gestiaph_auth";
--> statement-breakpoint
GRANT DELETE ON "two_factor" TO "gestiaph_auth";
--> statement-breakpoint
GRANT SELECT ("id", "key", "count", "last_request") ON "rate_limit" TO "gestiaph_auth";
--> statement-breakpoint
GRANT INSERT ("id", "key", "count", "last_request") ON "rate_limit" TO "gestiaph_auth";
--> statement-breakpoint
GRANT UPDATE ("count", "last_request") ON "rate_limit" TO "gestiaph_auth";
--> statement-breakpoint
GRANT DELETE ON "rate_limit" TO "gestiaph_auth";
