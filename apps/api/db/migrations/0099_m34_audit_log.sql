-- M34-1: audit_log append-only, hash-chained per coproperty (M34 RN-5; tests T-1 and T-2).
-- Numbering is provisional: the CTO renumbers at merge (max(main) + 1, when = max(main) + 100000), see docs/programa/migracoes-alocacao.md.
--
-- Guarantees, from the outside in:
--   1. The app role (gestiaph_app) has SELECT and INSERT only. It has no UPDATE, DELETE or TRUNCATE grant.
--   2. A trigger refuses UPDATE, DELETE and TRUNCATE for every role, including the owner (defence in depth).
--   3. A BEFORE INSERT trigger assigns seq, prev_hash and row_hash. The caller cannot choose them, so it cannot
--      forge a position in the chain. UNIQUE (coproperty_id, seq) makes two concurrent appends collide: the loser
--      gets 23505 and its transaction must be retried.
--   4. audit_log_chain_breaks(coproperty) recomputes every hash and reports the seq values where the chain breaks.
--      It detects an edit made by someone who bypassed 1 and 2 (for example a DBA with the trigger disabled).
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
	CONSTRAINT "audit_log_payload_pair_check" CHECK (("payload_ref" is null) = ("payload_hash" is null)),
	CONSTRAINT "audit_log_payload_hash_check" CHECK ("payload_hash" is null or "payload_hash" ~ '^[0-9a-f]{64}$')
);--> statement-breakpoint
CREATE INDEX "audit_log_coproperty_occurred_idx" ON "audit_log" ("coproperty_id", "occurred_at");--> statement-breakpoint
CREATE INDEX "audit_log_action_occurred_idx" ON "audit_log" ("action", "occurred_at");--> statement-breakpoint

ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "audit_log_tenant_select" ON "audit_log" AS PERMISSIVE FOR SELECT TO public
	USING ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "audit_log_tenant_insert" ON "audit_log" AS PERMISSIVE FOR INSERT TO public
	WITH CHECK ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint

REVOKE ALL ON "audit_log" FROM PUBLIC;--> statement-breakpoint
GRANT SELECT, INSERT ON "audit_log" TO gestiaph_app;--> statement-breakpoint

-- Append-only: refuse every change to an existing row or to the table, for every role.
CREATE OR REPLACE FUNCTION "audit_log_append_only"()
RETURNS trigger
LANGUAGE plpgsql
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
AS $$
  SELECT encode(
    sha256(convert_to(
      jsonb_build_array(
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

-- Assigns the chain position. Runs as the caller (SECURITY INVOKER), so the read of the previous row obeys RLS.
CREATE OR REPLACE FUNCTION "audit_log_chain"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  last_seq bigint;
  last_hash text;
BEGIN
  SELECT l.seq, l.row_hash INTO last_seq, last_hash
  FROM "audit_log" l
  WHERE l.coproperty_id = NEW.coproperty_id
  ORDER BY l.seq DESC
  LIMIT 1;

  NEW.seq := coalesce(last_seq, 0) + 1;
  NEW.prev_hash := coalesce(last_hash, repeat('0', 64));
  NEW.row_hash := "audit_log_row_hash"(
    NEW.coproperty_id, NEW.seq, NEW.actor_type, NEW.actor_id, NEW.action, NEW.entity_ref,
    NEW.payload_ref, NEW.payload_hash, NEW.occurred_at, NEW.prev_hash
  );
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "audit_log_chain_insert"
BEFORE INSERT ON "audit_log"
FOR EACH ROW EXECUTE FUNCTION "audit_log_chain"();--> statement-breakpoint

-- Verification: the seq values of every row whose position, link or hash does not match the chain. Empty means intact.
CREATE OR REPLACE FUNCTION "audit_log_chain_breaks"(p_coproperty_id uuid)
RETURNS SETOF bigint
LANGUAGE sql
STABLE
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
          o.coproperty_id, o.seq, o.actor_type, o.actor_id, o.action, o.entity_ref,
          o.payload_ref, o.payload_hash, o.occurred_at, o.prev_hash)
  ORDER BY o.seq
$$;
