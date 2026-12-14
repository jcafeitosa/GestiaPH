-- Money convention (#294, #295): every monetary column is integer minor units.
-- approval and fraud_assessment stored whole COP pesos in amount_cop; the
-- rename carries the unit change, so existing values are converted (x100).
ALTER TABLE "approval" RENAME COLUMN "amount_cop" TO "amount_minor";--> statement-breakpoint
UPDATE "approval" SET "amount_minor" = "amount_minor" * 100 WHERE "amount_minor" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "fraud_assessment" RENAME COLUMN "amount_cop" TO "amount_minor";--> statement-breakpoint
UPDATE "fraud_assessment" SET "amount_minor" = "amount_minor" * 100 WHERE "amount_minor" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_intents" RENAME COLUMN "amount_in_cents" TO "amount_minor";--> statement-breakpoint
-- platform_invoice, its lines and its credit notes were integer: the ceiling
-- was ~COP 21.4 million per row (#295). bigint removes it; the names follow the
-- same minor-unit convention (#294).
ALTER TABLE "platform_invoice" RENAME COLUMN "subtotal_cents" TO "subtotal_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" RENAME COLUMN "tax_cents" TO "tax_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" RENAME COLUMN "total_cents" TO "total_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "subtotal_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "tax_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice" ALTER COLUMN "total_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_invoice_line" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_invoice_line" ALTER COLUMN "amount_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_credit_note" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_credit_note" ALTER COLUMN "amount_minor" TYPE bigint;--> statement-breakpoint
ALTER TABLE "platform_opportunity" RENAME COLUMN "amount_cents" TO "amount_minor";--> statement-breakpoint
ALTER TABLE "platform_proposal" RENAME COLUMN "amount_cents" TO "amount_minor";
