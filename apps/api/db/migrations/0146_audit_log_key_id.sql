-- Audit chain key_id (CISO #633 condition 1): each row stores the key identifier that signed it.
-- Migration 0146 adds key_id column to audit_log and backfills existing rows.

-- 1) Add column as nullable first (no default), then backfill, then add constraints
ALTER TABLE "audit_log" ADD COLUMN "key_id" char(8);

-- 2) Backfill existing rows with sentinel "00000000" for rows created before this migration.
-- These rows were signed with the single pre-rotation key; their key_id is unknown but constant.
-- The canonicalRow function omits key_id when it equals "00000000" so their MACs remain valid.
UPDATE "audit_log" SET "key_id" = '00000000' WHERE "key_id" IS NULL;

-- 3) Now make it NOT NULL and add check constraint
ALTER TABLE "audit_log" ALTER COLUMN "key_id" SET NOT NULL;
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_key_id_check" CHECK ("key_id" ~ '^[0-9a-f]{8}$');

-- 4) Index for rotation queries (e.g., find all rows signed with a given key)
CREATE INDEX "audit_log_key_id_idx" ON "audit_log" USING btree ("coproperty_id", "key_id");

-- 5) Update audit_log_head table to track key_id of the head row (for rotation verification)
ALTER TABLE "audit_log_head" ADD COLUMN "last_key_id" char(8);
UPDATE "audit_log_head" SET "last_key_id" = '00000000' WHERE "last_key_id" IS NULL;
ALTER TABLE "audit_log_head" ALTER COLUMN "last_key_id" SET NOT NULL;
ALTER TABLE "audit_log_head" ADD CONSTRAINT "audit_log_head_last_key_id_check" CHECK ("last_key_id" ~ '^[0-9a-f]{8}$');
