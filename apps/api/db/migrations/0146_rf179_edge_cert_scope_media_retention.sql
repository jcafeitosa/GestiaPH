-- RF-179 (#451, video): two M71 hardening items.
-- 1) edge_device.cert_fingerprint was unique GLOBALLY: one copropiedad's device certificate
--    fingerprint blocked the same fingerprint in every other copropiedad (cross-tenant
--    interference from a value an attacker can learn). The unique index is now scoped per
--    copropiedad: (coproperty_id, cert_fingerprint). NULL fingerprints stay non-conflicting
--    under Postgres unique semantics, as before. No new policy (Regra C unaffected): the
--    existing copropertyIsolation RLS policy on edge_device is unchanged.
-- 2) Edge snapshots and plate hashes had no retention: snapshot_ref accumulated forever and
--    plate_hash (low-entropy HMAC, treated as PII) never expired. Per spec M71 §7
--    [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] the default retention is 30 days for
--    events/snapshots: edge_event_media_purge_expired clears snapshot_ref and plate_hash on
--    rows older than the retention (the event row stays as operational telemetry). Bounds
--    7..365 days are enforced in the function. Shape follows reservation_motivo_purge_expired
--    (0143): SECURITY DEFINER, tenant GUC checked inside, purge-mode flag, guard trigger so
--    the app role cannot rewrite media references outside the purge.
DROP INDEX IF EXISTS "edge_device_cert_fingerprint_uq";--> statement-breakpoint
CREATE UNIQUE INDEX "edge_device_coproperty_cert_fingerprint_uq" ON "edge_device" USING btree ("coproperty_id","cert_fingerprint");--> statement-breakpoint
-- Guard: outside purge mode an UPDATE may not touch snapshot_ref/plate_hash. Inside purge mode
-- (flag app.edge_event_media_purge) an UPDATE may only clear those two columns on a row that
-- still has them, changing nothing else.
CREATE OR REPLACE FUNCTION "edge_event_media_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF current_setting('app.edge_event_media_purge', true) = 'on' THEN
      IF (OLD.snapshot_ref IS NOT NULL OR OLD.plate_hash IS NOT NULL)
        AND NEW.snapshot_ref IS NULL AND NEW.plate_hash IS NULL
        AND (NEW.id, NEW.coproperty_id, NEW.device_id, NEW.camera_id, NEW.event_id, NEW.kind, NEW.label, NEW.score, NEW.occurred_at, NEW.received_at)
          IS NOT DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.device_id, OLD.camera_id, OLD.event_id, OLD.kind, OLD.label, OLD.score, OLD.occurred_at, OLD.received_at) THEN
        RETURN NEW;
      END IF;
      RAISE EXCEPTION 'edge_event media purge may only clear snapshot_ref and plate_hash';
    END IF;
    IF NEW.snapshot_ref IS NOT DISTINCT FROM OLD.snapshot_ref AND NEW.plate_hash IS NOT DISTINCT FROM OLD.plate_hash THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'edge_event snapshot_ref and plate_hash are purge-only: updates may not change them';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "edge_event_media_guard" BEFORE UPDATE ON "edge_event"
  FOR EACH ROW EXECUTE FUNCTION "edge_event_media_guard"();--> statement-breakpoint
-- Retention purge for snapshot references and plate hashes. Default 30 days (spec M71 §7,
-- provisional), configurable 7 to 365 days by the caller. Clears snapshot_ref and plate_hash
-- on events that occurred more than p_retention ago; the event rows themselves stay.
-- search_path lists pg_temp last (no temp-schema shadowing).
CREATE OR REPLACE FUNCTION "edge_event_media_purge_expired"(p_coproperty_id uuid, p_retention interval DEFAULT interval '30 days')
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  purged integer;
BEGIN
  IF p_coproperty_id IS DISTINCT FROM nullif(current_setting('app.coproperty_id', true), '')::uuid THEN
    RAISE EXCEPTION 'edge_event_media_purge_expired: coproperty does not match the tenant context';
  END IF;
  IF p_retention NOT BETWEEN interval '7 days' AND interval '365 days' THEN
    RAISE EXCEPTION 'edge_event_media_purge_expired: retention must be between 7 and 365 days';
  END IF;
  PERFORM set_config('app.edge_event_media_purge', 'on', true);
  UPDATE edge_event
     SET snapshot_ref = NULL,
         plate_hash = NULL
   WHERE coproperty_id = p_coproperty_id
     AND (snapshot_ref IS NOT NULL OR plate_hash IS NOT NULL)
     AND occurred_at <= now() - p_retention;
  GET DIAGNOSTICS purged = ROW_COUNT;
  PERFORM set_config('app.edge_event_media_purge', 'off', true);
  RETURN purged;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "edge_event_media_purge_expired"(uuid, interval) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "edge_event_media_purge_expired"(uuid, interval) TO gestiaph_app;
