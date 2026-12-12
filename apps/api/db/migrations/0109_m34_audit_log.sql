-- M34-1: audit_log append-only, chained per coproperty, each row authenticated with an HMAC (M34 RN-5; tests T-1, T-2).
-- Slot 0109 of the live migration queue (recorte of #597 over main; journal head was 0108).
-- Tables, checks, indexes and policies below are generated from schema.ts (rule C: TO gestiaph_app, ADR-001);
-- FORCE RLS, grants, triggers and functions at the end are manual SQL.
--
-- Who can do what (Seguranca C review, 2026-12-12):
--   * The database holds no key. row_hash is an HMAC-SHA256 computed by the API with a key from its environment
--     (AUDIT_CHAIN_HMAC_KEY, outside the database). A database operator who can rewrite rows cannot recompute a valid
--     row_hash, so an edit is caught by the API-side verification (src/modules/compliance/audit-log.ts).
--   * gestiaph_app has SELECT and INSERT on audit_log (no UPDATE/DELETE policy, no such grant), and
--     SELECT, INSERT, UPDATE on audit_log_head (the append lock; the chain trigger advances it as invoker).
--     Known residual (CISO rev3 R-2, accepted): the app role can move the head directly, which chain_breaks
--     detects as head-vs-last-row divergence; tail truncation + head reset by the owner is only caught by a
--     published signed checkpoint. Hardening path: SECURITY DEFINER chain function with a dedicated owner.
--   * A trigger refuses UPDATE, DELETE and TRUNCATE on audit_log for every role, including the owner.
--   * A BEFORE INSERT trigger checks that seq and prev_hash continue the head, then advances the head in the same
--     transaction. An out-of-order append raises audit_chain_out_of_order.
--   * audit_log_chain_breaks(coproperty) reports seq values where the structure breaks: a removed row, a broken
--     link, or a head that disagrees with the last row. It needs no key. It is SECURITY INVOKER: under RLS
--     another tenant's chain reads as empty, so it leaks nothing cross-tenant.
--
-- Lock order: the head row first, then the audit_log insert and its FK check. Appends never take another lock
-- before the head, so two appends for one coproperty wait on each other and cannot deadlock.
--
-- Row RLS: FORCE, tenant policy keyed by app.coproperty_id, TO gestiaph_app (rule C). No demo seed: seeding a
-- fake chain would forge HMAC rows the verifier must reject; the head row is created on first append.
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY NOT NULL,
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
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "audit_log_chain_unique" UNIQUE("coproperty_id","seq"),
	CONSTRAINT "audit_log_seq_check" CHECK ("audit_log"."seq" >= 1),
	CONSTRAINT "audit_log_actor_type_check" CHECK ("audit_log"."actor_type" in ('user', 'agent', 'system')),
	CONSTRAINT "audit_log_actor_id_check" CHECK ("audit_log"."actor_id" is null or (length("audit_log"."actor_id") between 1 and 128)),
	CONSTRAINT "audit_log_action_check" CHECK ("audit_log"."action" ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$' AND length("audit_log"."action") <= 120),
	CONSTRAINT "audit_log_entity_ref_check" CHECK (length("audit_log"."entity_ref") between 1 and 200),
	CONSTRAINT "audit_log_payload_ref_check" CHECK ("audit_log"."payload_ref" is null or length("audit_log"."payload_ref") between 1 and 200),
	CONSTRAINT "audit_log_payload_pair_check" CHECK (("audit_log"."payload_ref" is null) = ("audit_log"."payload_hash" is null)),
	CONSTRAINT "audit_log_payload_hash_check" CHECK ("audit_log"."payload_hash" is null or "audit_log"."payload_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "audit_log_prev_hash_check" CHECK ("audit_log"."prev_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "audit_log_row_hash_check" CHECK ("audit_log"."row_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "audit_log_head" (
	"coproperty_id" uuid PRIMARY KEY NOT NULL,
	"last_seq" bigint DEFAULT 0 NOT NULL,
	"last_hash" char(64) DEFAULT '0000000000000000000000000000000000000000000000000000000000000000' NOT NULL,
	CONSTRAINT "audit_log_head_last_seq_check" CHECK ("audit_log_head"."last_seq" >= 0),
	CONSTRAINT "audit_log_head_last_hash_check" CHECK ("audit_log_head"."last_hash" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "audit_log_head" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log_head" ADD CONSTRAINT "audit_log_head_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_coproperty_occurred_idx" ON "audit_log" USING btree ("coproperty_id","occurred_at");--> statement-breakpoint
CREATE INDEX "audit_log_action_occurred_idx" ON "audit_log" USING btree ("action","occurred_at");--> statement-breakpoint
CREATE POLICY "audit_log_tenant_select" ON "audit_log" AS PERMISSIVE FOR SELECT TO "gestiaph_app" USING ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "audit_log_tenant_insert" ON "audit_log" AS PERMISSIVE FOR INSERT TO "gestiaph_app" WITH CHECK ("audit_log"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "audit_log_head_tenant_isolation" ON "audit_log_head" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("audit_log_head"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("audit_log_head"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);
--> statement-breakpoint
ALTER TABLE "audit_log" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log_head" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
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

-- Checks the position against the head and advances the head. The row_hash (HMAC) is computed by the API.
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

  -- The timestamp may not run backwards and may not be in the future.
  SELECT max(l.occurred_at) INTO last_at FROM "audit_log" l WHERE l.coproperty_id = NEW.coproperty_id;
  IF last_at IS NOT NULL AND NEW.occurred_at < last_at THEN
    RAISE EXCEPTION 'audit_occurred_at_backwards' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.occurred_at > clock_timestamp() + interval '1 minute' THEN
    RAISE EXCEPTION 'audit_occurred_at_future' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE "audit_log_head"
  SET last_seq = NEW.seq, last_hash = NEW.row_hash
  WHERE coproperty_id = NEW.coproperty_id;

  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "audit_log_chain_insert"
BEFORE INSERT ON "audit_log"
FOR EACH ROW EXECUTE FUNCTION "audit_log_chain"();--> statement-breakpoint

-- Structural verification (no key needed): seq values where the sequence, the link or the head breaks.
-- An empty result means the structure is intact. The HMAC of each row is checked by the API (verifyAuditChain).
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
