-- Audit chain key_id (CISO #633 condition 1): each row stores the key identifier that signed it.
-- Migration 0151 adds key_id column to audit_log and backfills existing rows.

-- 1) Add column as nullable first (no default), then backfill, then add constraints
ALTER TABLE "audit_log" ADD COLUMN "key_id" char(8);--> statement-breakpoint

-- 2) Backfill existing rows with sentinel "00000000" for rows created before this migration.
-- These rows were signed with the single pre-rotation key; their key_id is unknown but constant.
-- The canonicalRow function omits key_id when it equals "00000000" so their MACs remain valid.
UPDATE "audit_log" SET "key_id" = '00000000' WHERE "key_id" IS NULL;--> statement-breakpoint

-- 3) Now make it NOT NULL and add check constraint
ALTER TABLE "audit_log" ALTER COLUMN "key_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_key_id_check" CHECK ("key_id" ~ '^[0-9a-f]{8}$');--> statement-breakpoint

-- 4) Index for rotation queries (e.g., find all rows signed with a given key)
CREATE INDEX "audit_log_key_id_idx" ON "audit_log" USING btree ("coproperty_id", "key_id");--> statement-breakpoint

-- 5) Update audit_log_head table to track key_id of the head row (for rotation verification)
ALTER TABLE "audit_log_head" ADD COLUMN "last_key_id" char(8);--> statement-breakpoint
UPDATE "audit_log_head" SET "last_key_id" = '00000000' WHERE "last_key_id" IS NULL;--> statement-breakpoint
ALTER TABLE "audit_log_head" ALTER COLUMN "last_key_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "audit_log_head" ADD CONSTRAINT "audit_log_head_last_key_id_check" CHECK ("last_key_id" ~ '^[0-9a-f]{8}$');--> statement-breakpoint

-- 6) Advance last_key_id with the head: same trigger as 0109, plus last_key_id = NEW.key_id
CREATE OR REPLACE FUNCTION "audit_log_chain"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  head_seq bigint;
  head_hash text;
  last_at timestamp with time zone;
BEGIN
  SELECT h.last_seq, h.last_hash INTO head_seq, head_hash
  FROM "audit_log_head" h
  WHERE h.coproperty_id = NEW.coproperty_id
  FOR UPDATE;
  IF head_seq IS NULL THEN
    RAISE EXCEPTION 'audit_log_head missing for coproperty' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.seq IS DISTINCT FROM head_seq + 1 OR NEW.prev_hash IS DISTINCT FROM head_hash THEN
    RAISE EXCEPTION 'audit_chain_out_of_order' USING ERRCODE = 'check_violation';
  END IF;
  SELECT max(l.occurred_at) INTO last_at FROM "audit_log" l WHERE l.coproperty_id = NEW.coproperty_id;
  IF last_at IS NOT NULL AND last_at > NEW.occurred_at THEN
    RAISE EXCEPTION 'audit_occurred_at_backwards' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.occurred_at > clock_timestamp() + interval '1 minute' THEN
    RAISE EXCEPTION 'audit_occurred_at_future' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE "audit_log_head"
  SET last_seq = NEW.seq, last_hash = NEW.row_hash, last_key_id = NEW.key_id
  WHERE coproperty_id = NEW.coproperty_id;
  RETURN NEW;
END;
$$;--> statement-breakpoint
