-- M7 motivo retention (0139, Q-5/#868): Ley 1581 policy for reservation.motivo (the RN-6 free text of a
-- booking made in the titular's name since migration 0130). The text is personal data with a purpose
-- (document who booked in the titular's name) and is kept at most 12 months after the reservation ends
-- (ends_at), the claims/audit window; past that it is anonymised in place (motivo = null,
-- motivo_purged_at set) while the reservation row stays for operations, the same pattern as the visitor
-- purge of migration 0124. Early suppression at the titular's request (Ley 1581 art. 8) uses
-- reservation_motivo_erase once the reservation has ended. The event store never carried the text
-- (created.v1 has only hasMotivo, CTO #313), so no append-only record needs suppression.
-- Both functions run as owner (SECURITY DEFINER) because gestiaph_app holds no UPDATE grant on
-- reservation beyond status (migration 0088); each one checks the tenant GUC itself.
-- The schema statements below are the drizzle-kit diff of schema.ts for this turn (queue rule 3).
ALTER TABLE "reservation" ADD COLUMN "motivo_purged_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "reservation_motivo_purge_idx" ON "reservation" USING btree ("coproperty_id","ends_at") WHERE "reservation"."motivo" is not null;--> statement-breakpoint
ALTER TABLE "reservation" ADD CONSTRAINT "reservation_motivo_purge_check" CHECK ("reservation"."motivo_purged_at" is null or "reservation"."motivo" is null);
CREATE OR REPLACE FUNCTION "reservation_motivo_purge_expired"(p_coproperty_id uuid, p_retention interval DEFAULT interval '12 months')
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
  IF NOT (p_retention BETWEEN interval '30 days' AND interval '24 months') THEN
    RAISE EXCEPTION 'reservation_motivo_purge_expired: retention must be between 30 days and 24 months';
  END IF;
  UPDATE "reservation"
     SET "motivo" = NULL,
         "motivo_purged_at" = now()
   WHERE "coproperty_id" = p_coproperty_id
     AND "motivo" IS NOT NULL
     AND "motivo_purged_at" IS NULL
     AND now() > "ends_at" + p_retention;
  GET DIAGNOSTICS purged = ROW_COUNT;
  RETURN purged;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "reservation_motivo_purge_expired"(uuid, interval) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "reservation_motivo_purge_expired"(uuid, interval) TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "reservation_motivo_erase"(p_coproperty_id uuid, p_reservation_id text)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  erased integer;
BEGIN
  IF p_coproperty_id IS DISTINCT FROM nullif(current_setting('app.coproperty_id', true), '')::uuid THEN
    RAISE EXCEPTION 'reservation_motivo_erase: coproperty does not match the tenant context';
  END IF;
  UPDATE "reservation"
     SET "motivo" = NULL,
         "motivo_purged_at" = now()
   WHERE "coproperty_id" = p_coproperty_id
     AND "id" = p_reservation_id
     AND "motivo" IS NOT NULL
     AND "motivo_purged_at" IS NULL
     AND now() > "ends_at";
  GET DIAGNOSTICS erased = ROW_COUNT;
  RETURN erased;
END;
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "reservation_motivo_erase"(uuid, text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "reservation_motivo_erase"(uuid, text) TO gestiaph_app;
