-- QA M6 F-08 (#565) + F-10 (#567). One queue turn (0129), two schema fixes.
--
-- Snapshot note: 0129_snapshot.json is the full schema state, regenerated from schema.ts with
-- the prevId of the 0128 snapshot on the main. This SQL applies only the changes below.

-- #565 (F-08), RN-6: a crisis records its approver in its own column, never in created_by.
-- NOT VALID: old crisis rows (if any) are kept; every new or updated row is checked.
ALTER TABLE "announcement" ADD COLUMN "approved_by" text;--> statement-breakpoint
ALTER TABLE "announcement" ADD CONSTRAINT "announcement_approver_check" CHECK (("announcement"."layer" = 'crisis' and "announcement"."approved_by" is not null and char_length("announcement"."approved_by") between 1 and 128)
        or ("announcement"."layer" <> 'crisis' and "announcement"."approved_by" is null)) NOT VALID;--> statement-breakpoint

-- #567 (F-10): edge_announce is pre-tenant but carries the tenant link once claimed.
-- Rule C: the policy is TO gestiaph_app. Three admitted paths: own bound rows, the code
-- hash presented for a claim, the poll token hash presented by the appliance. Nothing
-- lists the table and, without one of those settings, no row is visible (fail closed).
ALTER TABLE "edge_announce" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "edge_announce_app_access" ON "edge_announce" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("edge_announce"."bound_coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid
        or "edge_announce"."code_hash" = nullif(current_setting('app.edge_announce_code_hash', true), '')
        or "edge_announce"."poll_token_hash" = nullif(current_setting('app.edge_announce_poll_token_hash', true), '')) WITH CHECK ("edge_announce"."bound_coproperty_id" is null or "edge_announce"."bound_coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
ALTER TABLE "edge_announce" FORCE ROW LEVEL SECURITY;
