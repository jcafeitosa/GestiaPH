DROP INDEX "insurance_claim_payment_idempotency_unique";--> statement-breakpoint
DROP INDEX "insurance_claim_idempotency_unique";--> statement-breakpoint
DROP INDEX "insurance_policy_idempotency_unique";--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" ALTER COLUMN "idempotency_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "insurance_claim_payment" ALTER COLUMN "request_hash" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "insurance_claim" ALTER COLUMN "idempotency_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "insurance_claim" ALTER COLUMN "request_hash" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "insurance_policy" ALTER COLUMN "idempotency_key" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "insurance_policy" ALTER COLUMN "request_hash" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_claim_payment_idempotency_unique" ON "insurance_claim_payment" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_claim_idempotency_unique" ON "insurance_claim" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
CREATE UNIQUE INDEX "insurance_policy_idempotency_unique" ON "insurance_policy" USING btree ("coproperty_id","idempotency_key");--> statement-breakpoint
ALTER TABLE "insurance_claim" ADD CONSTRAINT "insurance_claim_payee_before_payment_check" CHECK ("insurance_claim"."amount_paid_minor" is null or "insurance_claim"."payee_kind" is not null);