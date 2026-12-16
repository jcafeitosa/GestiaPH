-- #679 repair: 0104's backfill touched 0 rows on deployed DBs. The prod migrate job connects as the table owner
-- (gestiaph_owner) with no app.user_id, and the FORCE RLS policies on platform_outbox_event / platform_lead /
-- platform_client_account all require app.user_id = a platform_operator grant, so every row was filtered out
-- (UPDATE 0, proven in an isolated DB run as gestiaph_owner; 0104 now wraps its statement in DISABLE/ENABLE
-- ROW LEVEL SECURITY for fresh databases). This migration re-runs the identical backfill on databases that
-- already applied 0104: the IS NULL guard makes it idempotent and preserves accounts already linked.
-- Temporary permissive policies TO the owner let the migrator session read the won events/leads and update the
-- accounts; they are dropped right after, inside the same migration transaction. RLS itself stays enabled.
CREATE POLICY "won_lead_backfill_outbox_select" ON "platform_outbox_event" FOR SELECT TO gestiaph_owner USING (true);--> statement-breakpoint
CREATE POLICY "won_lead_backfill_lead_select" ON "platform_lead" FOR SELECT TO gestiaph_owner USING (true);--> statement-breakpoint
CREATE POLICY "won_lead_backfill_account_update" ON "platform_client_account" FOR UPDATE TO gestiaph_owner USING (true) WITH CHECK (true);--> statement-breakpoint
-- UPDATE also reads the target rows, so the account needs a SELECT policy TO the owner as well.
CREATE POLICY "won_lead_backfill_account_select" ON "platform_client_account" FOR SELECT TO gestiaph_owner USING (true);--> statement-breakpoint
WITH raw AS (
  SELECT e.payload ->> 'account_id' AS account_key, e.payload ->> 'lead_id' AS lead_key, e.created_at
  FROM "platform_outbox_event" e
  WHERE e.topic = 'platform.lead.won'
), typed AS (
  SELECT
    CASE WHEN account_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN account_key::uuid END AS account_id,
    CASE WHEN lead_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN lead_key::uuid END AS lead_id,
    created_at
  FROM raw
), picked AS (
  SELECT DISTINCT ON (t.account_id) t.account_id, t.lead_id
  FROM typed t
  JOIN "platform_lead" l ON l.id = t.lead_id AND l.stage = 'won'
  WHERE t.account_id IS NOT NULL
  ORDER BY t.account_id, t.created_at DESC
)
UPDATE "platform_client_account" a
SET "won_lead_id" = p.lead_id
FROM picked p
WHERE a.id = p.account_id
  AND a.kind = 'management_company'
  AND a.won_lead_id IS NULL;--> statement-breakpoint
DROP POLICY "won_lead_backfill_account_select" ON "platform_client_account";--> statement-breakpoint
DROP POLICY "won_lead_backfill_account_update" ON "platform_client_account";--> statement-breakpoint
DROP POLICY "won_lead_backfill_lead_select" ON "platform_lead";--> statement-breakpoint
DROP POLICY "won_lead_backfill_outbox_select" ON "platform_outbox_event";--> statement-breakpoint
