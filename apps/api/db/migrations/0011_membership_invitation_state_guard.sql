-- The column grant in 0010 lets the app update status/accepted_by/accepted_at. This trigger guards status only: it
-- allows the two legal transitions pending -> accepted and pending -> expired, and freezes terminal rows.
CREATE OR REPLACE FUNCTION "membership_invitation_state_guard"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'pending' OR NEW.status = 'pending' THEN
    RAISE EXCEPTION 'membership_invitation state is terminal (%); transition to % rejected', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "membership_invitation_state_guard" BEFORE UPDATE ON "membership_invitation" FOR EACH ROW EXECUTE FUNCTION "membership_invitation_state_guard"();
