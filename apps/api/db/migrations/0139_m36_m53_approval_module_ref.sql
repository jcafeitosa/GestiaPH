-- #545 (M36 RN-12 / M53 RN-28): a fraud hold opens its council vote as an M53 approval flow
-- (subject fraud_hold/<hold id>). Only the module_ref catalog grows; no new policy (regra C: the
-- existing approval_tenant_isolation TO gestiaph_app already scopes the new rows).
ALTER TABLE "approval" DROP CONSTRAINT "approval_module_ref_check";--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_module_ref_check" CHECK ("approval"."module_ref" in ('M36', 'M32', 'M10', 'M53'));