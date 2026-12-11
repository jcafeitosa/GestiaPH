-- M34-1: audit_log append-only, hash-chained per coproperty (M34 RN-5; tests T-1 and T-2).
-- Numbering is provisional: the CTO renumbers at merge (max(main) + 1, when = max(main) + 100000), see docs/programa/migracoes-alocacao.md.
--
-- Guarantees, from the outside in:
--   1. The app role (gestiaph_app) has SELECT and INSERT only on audit_log. No UPDATE, DELETE or TRUNCATE.
--   2. A trigger refuses UPDATE, DELETE and TRUNCATE for every role, including the owner (defence in depth).
--   3. A BEFORE INSERT trigger assigns id-independent chain fields: seq, prev_hash, row_hash and occurred_at (server clock).
--      The caller cannot choose a position in the chain, a timestamp or a hash.
--   4. Appends for one coproperty are serialized by a row lock on audit_log_head (one row per coproperty). A concurrent
--      append waits for the lock; it does not fail. The head is read and advanced in the same transaction as the insert.
--   5. audit_log_chain_breaks(coproperty) recomputes every hash and reports the seq values where the chain breaks:
--      a changed row, a removed row, or a broken link.
--
-- Row RLS: the same tenant policy as the other tenant tables (FORCE RLS keyed by app.coproperty_id).

CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"seq" bigint NOT NULL,
	"actor_type" text NOT NULL,
	"actor_id" text,
	"action" text NOT NULL,
	"entity_ref" text NOT NULL,
	"payload_ref" text,
	"payload_hash" char(64),
	"prev_hash" char(64) NOT NULL,
	"row_hash" char(64) NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action,
	CONSTRAINT "audit_log_chain_unique" UNIQUE ("coproperty_id", "seq"),
	CONSTRAINT "audit_log_seq_check" CHECK ("seq" >= 1),
	CONSTRAINT "audit_log_actor_type_check" CHECK ("actor_type" in ('user', 'agent', 'system')),
	CONSTRAINT "audit_log_actor_id_check" CHECK ("actor_id" is null or (length("actor_id") between 1 and 128)),
	CONSTRAINT "audit_log_action_check" CHECK ("action" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' AND length("action") <= 120),
	CONSTRAINT "audit_log_entity_ref_check" CHECK (length("entity_ref") between 1 and 200),
	CONSTRAINT "audit_log_payload_ref_check" CHECK ("payload_ref" is null or length("payload_ref") between 1 and 200),
	CONSTRAINT "audit_log_payload_pair_check" CHECK (("payload_ref" is null) = ("payload_hash" is null)),
	CONSTRAINT "audit_log_payload_hash_check" CHECK ("payload_hash" is null or "payload_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "audit_log_prev_hash_check" CHECK ("prev_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "audit_log_row_hash_check" CHECK ("row_hash" ~ '^[0-9a-f]{64}$')
);--> statement-breakpoint
CREATE INDEX "audit_log_coproperty_occurred_idx" ON "audit_log" ("coproperty_id", "occurred_at");--> statement-breakpoint
CREATE INDEX "audit_log_action_occurred_idx" ON "audit_log" ("action", "occurred_at");--> statement-breakpoint

-- The chain head: last seq and hash per coproperty. Its row lock serializes appends for that coproperty.
CREATE TABLE "audit_log_head" (
	"coproperty_id" uuid PRIMARY KEY NOT NULL,
	"last_seq" bigint NOT NULL DEFAULT 0,
	"last_hash" char(64) NOT NULL DEFAULT '0000000000000000000000000000000000000000000000000000000000000000',
	CONSTRAINT "audit_log_head_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action,
	CONSTRAINT "audit_log_head_last_seq_check" CHECK ("last_seq" >= 0),
	CONSTRAINT "audit_log_head_last_hash_check" CHECK ("last_hash" ~ '^[0-9a-f]{64}$')
);--> statement-breakpoint

ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "audit_log_tenant_select" ON "audit_log" AS PERMISSIVE FOR SELECT TO public
	USING ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "audit_log_tenant_insert" ON "audit_log" AS PERMISSIVE FOR INSERT TO public
	WITH CHECK ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "audit_log_head" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log_head" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "audit_log_head_tenant_isolation" ON "audit_log_head" AS PERMISSIVE FOR ALL TO public
	USING ("audit_log_head"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid)
	WITH CHECK ("audit_log_head"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint

REVOKE ALL ON "audit_log" FROM PUBLIC;--> statement-breakpoint
GRANT SELECT, INSERT ON "audit_log" TO gestiaph_app;--> statement-breakpoint
REVOKE ALL ON "audit_log_head" FROM PUBLIC;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "audit_log_head" TO gestiaph_app;--> statement-breakpoint

-- Append-only: refuse every change to an existing row or to the table, for every role.
CREATE OR REPLACE FUNCTION "audit_log_append_only"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only' USING ERRCODE = 'insufficient_privilege';
END;
$$;--> statement-breakpoint
CREATE TRIGGER "audit_log_no_update_delete"
BEFORE UPDATE OR DELETE ON "audit_log"
FOR EACH ROW EXECUTE FUNCTION "audit_log_append_only"();--> statement-breakpoint
CREATE TRIGGER "audit_log_no_truncate"
BEFORE TRUNCATE ON "audit_log"
FOR EACH STATEMENT EXECUTE FUNCTION "audit_log_append_only"();--> statement-breakpoint

-- The hash of one row. Canonical form: a JSON array of text values, so no separator can be spoofed by a value.
CREATE OR REPLACE FUNCTION "audit_log_row_hash"(
  p_id uuid,
  p_coproperty_id uuid,
  p_seq bigint,
  p_actor_type text,
  p_actor_id text,
  p_action text,
  p_entity_ref text,
  p_payload_ref text,
  p_payload_hash text,
  p_occurred_at timestamp with time zone,
  p_prev_hash text
)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT encode(
    sha256(convert_to(
      jsonb_build_array(
        p_id::text,
        p_coproperty_id::text,
        p_seq::text,
        p_actor_type,
        p_actor_id,
        p_action,
        p_entity_ref,
        p_payload_ref,
        p_payload_hash,
        to_char(p_occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        p_prev_hash
      )::text,
      'UTF8'
    )),
    'hex'
  )
$$;--> statement-breakpoint

-- Lock order: the head row first, then the audit_log insert and its FK check. Appends never take another lock
-- before the head, so two appends cannot deadlock with each other.
-- Assigns the chain position and the server timestamp. Runs as the caller (SECURITY INVOKER): the head row is
-- reached only through the tenant policy, and the row lock makes concurrent appends for one coproperty wait.
CREATE OR REPLACE FUNCTION "audit_log_chain"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  head_seq bigint;
  head_hash text;
BEGIN
  INSERT INTO "audit_log_head" (coproperty_id) VALUES (NEW.coproperty_id)
  ON CONFLICT (coproperty_id) DO NOTHING;

  SELECT h.last_seq, h.last_hash INTO head_seq, head_hash
  FROM "audit_log_head" h
  WHERE h.coproperty_id = NEW.coproperty_id
  FOR UPDATE;

  NEW.occurred_at := clock_timestamp();
  NEW.seq := head_seq + 1;
  NEW.prev_hash := head_hash;
  NEW.row_hash := "audit_log_row_hash"(
    NEW.id, NEW.coproperty_id, NEW.seq, NEW.actor_type, NEW.actor_id, NEW.action, NEW.entity_ref,
    NEW.payload_ref, NEW.payload_hash, NEW.occurred_at, NEW.prev_hash
  );

  UPDATE "audit_log_head"
  SET last_seq = NEW.seq, last_hash = NEW.row_hash
  WHERE coproperty_id = NEW.coproperty_id;

  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "audit_log_chain_insert"
BEFORE INSERT ON "audit_log"
FOR EACH ROW EXECUTE FUNCTION "audit_log_chain"();--> statement-breakpoint

-- Verification: the seq values of every row whose position, link or hash does not match the chain, and the
-- chain head when its seq or hash disagrees with the last row (a removed tail, or an edited head). Empty means intact.
-- The head is writable by gestiaph_app for the lock: a forged head breaks this check or the next append (unique seq).
CREATE OR REPLACE FUNCTION "audit_log_chain_breaks"(p_coproperty_id uuid)
RETURNS SETOF bigint
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  WITH ordered AS (
    SELECT
      l.*,
      lag(l.row_hash) OVER w AS previous_hash,
      lag(l.seq) OVER w AS previous_seq
    FROM "audit_log" l
    WHERE l.coproperty_id = p_coproperty_id
    WINDOW w AS (ORDER BY l.seq)
  )
  SELECT o.seq
  FROM ordered o
  WHERE o.seq IS DISTINCT FROM coalesce(o.previous_seq, 0) + 1
     OR o.prev_hash IS DISTINCT FROM coalesce(o.previous_hash, repeat('0', 64))
     OR o.row_hash IS DISTINCT FROM "audit_log_row_hash"(
          o.id, o.coproperty_id, o.seq, o.actor_type, o.actor_id, o.action, o.entity_ref,
          o.payload_ref, o.payload_hash, o.occurred_at, o.prev_hash)
  UNION ALL
  SELECT x.seq
  FROM (
    SELECT
      coalesce((SELECT max(l.seq) FROM "audit_log" l WHERE l.coproperty_id = p_coproperty_id), 0) AS seq,
      coalesce((SELECT l.row_hash FROM "audit_log" l WHERE l.coproperty_id = p_coproperty_id ORDER BY l.seq DESC LIMIT 1), repeat('0', 64)) AS hash,
      coalesce((SELECT h.last_seq FROM "audit_log_head" h WHERE h.coproperty_id = p_coproperty_id), 0) AS head_seq,
      coalesce((SELECT h.last_hash FROM "audit_log_head" h WHERE h.coproperty_id = p_coproperty_id), repeat('0', 64)) AS head_hash
  ) x
  WHERE x.seq IS DISTINCT FROM x.head_seq OR x.hash IS DISTINCT FROM x.head_hash
  ORDER BY 1
$$;
