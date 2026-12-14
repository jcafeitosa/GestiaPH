-- M7 motivo retention (0140, issue #868, M7 Q-5): the on-behalf motivo text (0130) gets a bounded
-- life. Legal basis (provisional, [RESOLVIDO-PROVISORIO, revisao juridica pendente]): Ley 1581 art. 4 b
-- (finalidad: audit of the on-behalf act and reservation disputes) and 4 c (minimization: 500-char cap,
-- only on on-behalf bookings, never in the event store), Decreto 1377 art. 11 (temporalidad). The text is
-- kept 12 months from the reservation end and then anonymized; the reservation row stays as operational
-- history and the created event keeps only its hasMotivo flag (no text there to purge).
--
-- Column, partial index and CHECK come from drizzle-kit (schema.ts, snapshot 0140). The guard trigger and
-- the purge function are hand-written, same shape as visitor_log_purge_expired (0124): SECURITY DEFINER,
-- tenant GUC checked inside, external scheduler calls it per tenant. With p_unit_id the function instead
-- purges that unit's ended reservations ahead of the calendar: the titular suppression path (Ley 1581
-- arts. 8 e and 15), only under a recorded reclamo. gestiaph_app holds no UPDATE grant on motivo, so the
-- app role cannot purge outside this function; the trigger also refuses motivo writes outside purge mode.

ALTER TABLE "reservation" ADD COLUMN "motivo_purged_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "reservation_motivo_purge_idx" ON "reservation" USING btree ("coproperty_id","ends_at") WHERE "reservation"."motivo" is not null;--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_motivo_purge_check" CHECK ("reservation"."motivo_purged_at" is null or "reservation"."motivo" is null);--> statement-breakpoint
-- Guard: outside purge mode an UPDATE may not touch motivo/motivo_purged_at (status transitions pass
-- untouched). Inside purge mode (flag app.reservation_motivo_purge) an UPDATE may only anonymize a live
-- motivo: clear the text, stamp motivo_purged_at, change nothing else.
CREATE OR REPLACE FUNCTION "reservation_motivo_guard"() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF current_setting('app.reservation_motivo_purge', true) = 'on' THEN
      IF OLD.motivo_purged_at IS NULL AND NEW.motivo_purged_at IS NOT NULL AND NEW.motivo IS NULL
        AND (NEW.id, NEW.coproperty_id, NEW.area_id, NEW.unit_id, NEW.legacy_unit_ref, NEW.booked_by_user_id,
             NEW.starts_at, NEW.ends_at, NEW.guest_count, NEW.status)
          IS NOT DISTINCT FROM (OLD.id, OLD.coproperty_id, OLD.area_id, OLD.unit_id, OLD.legacy_unit_ref,
             OLD.booked_by_user_id, OLD.starts_at, OLD.ends_at, OLD.guest_count, OLD.status) THEN
        RETURN NEW;
      END IF;
      RAISE EXCEPTION 'reservation motivo purge may only anonymise a live motivo';
    END IF;
    IF NEW.motivo IS NOT DISTINCT FROM OLD.motivo AND NEW.motivo_purged_at IS NOT DISTINCT FROM OLD.motivo_purged_at THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'reservation motivo is purge-only: updates may not change motivo';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "reservation_motivo_guard" BEFORE UPDATE ON "reservation"
  FOR EACH ROW EXECUTE FUNCTION "reservation_motivo_guard"();--> statement-breakpoint
-- Retention purge. Default 365 days after the reservation ends, configurable 30 days to 5 years by the
-- caller. Criteria: motivo present and not purged, reservation already ended, and (retention mode) ended
-- more than p_retention ago, or (p_unit_id given) belonging to that unit. Returns rows anonymized.
-- search_path lists pg_temp last (no temp-schema shadowing).
CREATE OR REPLACE FUNCTION "reservation_motivo_purge_expired"(p_coproperty_id uuid, p_retention interval DEFAULT interval '365 days', p_unit_id uuid DEFAULT NULL)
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
    RAISE EXCEPTION 'reservation_motivo_purge_expired: coproperty does not match the tenant context';
  END IF;
  IF p_retention NOT BETWEEN interval '30 days' AND interval '1825 days' THEN
    RAISE EXCEPTION 'reservation_motivo_purge_expired: retention must be between 30 and 1825 days';
  END IF;
  PERFORM set_config('app.reservation_motivo_purge', 'on', true);
  UPDATE reservation
     SET motivo = NULL,
         motivo_purged_at = now()
   WHERE coproperty_id = p_coproperty_id
     AND motivo IS NOT NULL
     AND motivo_purged_at IS NULL
     AND now() >= ends_at
     AND (
       (p_unit_id IS NOT NULL AND unit_id = p_unit_id)
       OR (p_unit_id IS NULL AND now() - p_retention > ends_at)
     );
  GET DIAGNOSTICS purged = ROW_COUNT;
  PERFORM set_config('app.reservation_motivo_purge', 'off', true);
  RETURN purged;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "reservation_motivo_purge_expired"(uuid, interval, uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "reservation_motivo_purge_expired"(uuid, interval, uuid) TO gestiaph_app;
