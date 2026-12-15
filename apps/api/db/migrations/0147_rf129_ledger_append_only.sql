-- RF-129 (#401, CFO-P1-9): the M8 money ledger is append-only in truth.
-- billing_charge (a posted cargo, fund_kind snapshot included) and
-- payment_settlement (the settlement header) accepted a blanket UPDATE from
-- gestiaph_app (grants of 0135) and any UPDATE/DELETE from the owner (no
-- trigger): a posted amount or fund kind could be rewritten after the fact.
-- payment_allocation is already append-only since 0135 (SELECT/INSERT grants
-- only plus the payment_allocation_no_update_delete trigger) and is untouched.
-- No new policy (Regra C unaffected): the copropertyIsolation policies of 0135
-- stay as they are; only grants narrow to the columns the code moves, and guard
-- triggers (shape of fiscal_queue_item_guard in 0128 and
-- platform_fiscal_document_guard in 0140) bind every role, owner included.
-- Legitimate flows preserved: settleWompiTransaction moves billing_charge
-- open -> settled and sets payment_settlement.unapplied_minor in the same
-- transaction; an estorno is a new payment_allocation row (kind = 'reversal',
-- reversal_of + reason) plus the compensating settled -> open reopen, never an
-- edit. void is terminal for a charge; reversed is terminal for a settlement.
-- fund_movement / journal_entry tables do not exist on main yet (the funds and
-- journal rules live in the pure domains of tesoreria/fiscal, M45/M13), so
-- there is no such table to guard here; the fund_kind snapshots on the charge
-- and allocation rows are immutable identity under these guards.
REVOKE UPDATE ON "billing_charge" FROM gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status") ON "billing_charge" TO gestiaph_app;--> statement-breakpoint
REVOKE UPDATE ON "payment_settlement" FROM gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("unapplied_minor", "status") ON "payment_settlement" TO gestiaph_app;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "billing_charge_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'billing_charge is never deleted (M8 ledger, #401)';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.coproperty_id IS DISTINCT FROM OLD.coproperty_id
     OR NEW.country_code IS DISTINCT FROM OLD.country_code OR NEW.unit_id IS DISTINCT FROM OLD.unit_id
     OR NEW.period IS DISTINCT FROM OLD.period OR NEW.concept IS DISTINCT FROM OLD.concept
     OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor OR NEW.fund_kind IS DISTINCT FROM OLD.fund_kind
     OR NEW.due_date IS DISTINCT FROM OLD.due_date OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'billing_charge identity is immutable (M8 ledger, #401)';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status = 'open' AND NEW.status IN ('settled', 'void'))
    OR (OLD.status = 'settled' AND NEW.status = 'open')
  ) THEN
    RAISE EXCEPTION 'billing_charge cannot move from % to % (M8 ledger, #401)', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "billing_charge_guard" BEFORE UPDATE OR DELETE ON "billing_charge"
  FOR EACH ROW EXECUTE FUNCTION "billing_charge_guard"();--> statement-breakpoint
CREATE OR REPLACE FUNCTION "payment_settlement_guard"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'payment_settlement is never deleted (M8 ledger, #401)';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.coproperty_id IS DISTINCT FROM OLD.coproperty_id
     OR NEW.payment_intent_id IS DISTINCT FROM OLD.payment_intent_id
     OR NEW.wompi_transaction_id IS DISTINCT FROM OLD.wompi_transaction_id
     OR NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
     OR NEW.applied_at IS DISTINCT FROM OLD.applied_at THEN
    RAISE EXCEPTION 'payment_settlement identity is immutable (M8 ledger, #401)';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       OLD.status = 'applied' AND NEW.status = 'reversed'
  ) THEN
    RAISE EXCEPTION 'payment_settlement cannot move from % to % (M8 ledger, #401)', OLD.status, NEW.status;
  END IF;
  -- unapplied_minor is written once, in the settlement transaction itself,
  -- while the settlement is still applied; a reversed settlement is terminal
  -- and its leftover credit cannot be rewritten afterwards.
  IF NEW.unapplied_minor IS DISTINCT FROM OLD.unapplied_minor AND OLD.status <> 'applied' THEN
    RAISE EXCEPTION 'payment_settlement unapplied credit is frozen once reversed (M8 ledger, #401)';
  END IF;
  RETURN NEW;
END;
$$;--> statement-breakpoint
CREATE TRIGGER "payment_settlement_guard" BEFORE UPDATE OR DELETE ON "payment_settlement"
  FOR EACH ROW EXECUTE FUNCTION "payment_settlement_guard"();
