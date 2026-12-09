-- Wompi RLS option A (docs/programa/decisoes-do-dono-2026-12-09.md): wompi_webhook_events is deny-all
-- for the app role. RLS is enabled with no policy and no grant to gestiaph_app. The webhook path
-- persists through the SECURITY DEFINER function below, which runs as the table owner.
ALTER TABLE "wompi_webhook_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "wompi_record_event"(p_checksum text, p_event text, p_transaction_id text, p_status text, p_payload jsonb)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH inserted AS (
    INSERT INTO wompi_webhook_events (checksum, event, transaction_id, status, payload)
    VALUES (p_checksum, p_event, p_transaction_id, p_status, p_payload)
    ON CONFLICT (checksum) DO NOTHING
    RETURNING id
  )
  SELECT EXISTS (SELECT 1 FROM inserted);
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "wompi_record_event"(text, text, text, text, jsonb) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "wompi_record_event"(text, text, text, text, jsonb) TO gestiaph_app;
