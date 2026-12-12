-- G-PLATFORM-ADMIN (PLAT-15): L0 platform roles. They are grants on platform_role_grant only.
-- They add no policy on tenant tables, so they do not inherit L1/L2 read access (no coproperty_id scope).
-- Only platform_operator passes the platform guard today; support/finance/compliance routes are not enabled yet.
ALTER TABLE "platform_role_grant" DROP CONSTRAINT "platform_role_grant_role_check";--> statement-breakpoint
ALTER TABLE "platform_role_grant" ADD CONSTRAINT "platform_role_grant_role_check" CHECK ("platform_role_grant"."role" in ('platform_operator', 'platform_support', 'platform_finance', 'platform_compliance'));
