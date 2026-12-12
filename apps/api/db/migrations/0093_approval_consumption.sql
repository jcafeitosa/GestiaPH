-- M36 single-use consumption (CEO 2026-12-10, CISO: consumo do voto na mesma transação). An approval is bound to the act
-- it authorizes (subject_type, subject_id) and is consumed exactly once. approval_consumption is append-only: the app
-- can read and insert it, never update or delete. UNIQUE(coproperty_id, approval_id) is the second-consumer guard; the
-- composite FK keeps the consumption in the approval's own copropiedad. Written in the same transaction as the act.
ALTER TABLE "approval" ADD COLUMN "subject_type" text;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "subject_id" text;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_subject_pair_check" CHECK (("approval"."subject_type" is null) = ("approval"."subject_id" is null));--> statement-breakpoint
CREATE TABLE "approval_consumption" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"consumed_by" text NOT NULL,
	"consumed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_consumption_approval_unique" UNIQUE("coproperty_id","approval_id")
);--> statement-breakpoint
ALTER TABLE "approval_consumption" ADD CONSTRAINT "approval_consumption_approval_fk" FOREIGN KEY ("coproperty_id","approval_id") REFERENCES "public"."approval"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_consumption" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_consumption" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "approval_consumption_tenant_isolation" ON "approval_consumption" AS PERMISSIVE FOR ALL TO public USING ("approval_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval_consumption"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only for the app: no UPDATE, no DELETE.
GRANT SELECT, INSERT ON "approval_consumption" TO gestiaph_app;--> statement-breakpoint
-- The act an approval authorizes is fixed once set: UPDATE may change status, but never re-point the subject.
CREATE OR REPLACE FUNCTION approval_subject_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.subject_type IS NOT NULL AND (NEW.subject_type IS DISTINCT FROM OLD.subject_type OR NEW.subject_id IS DISTINCT FROM OLD.subject_id) THEN
    RAISE EXCEPTION 'approval subject is immutable once set' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;--> statement-breakpoint
CREATE TRIGGER "approval_subject_immutable" BEFORE UPDATE OF "subject_type", "subject_id" ON "approval" FOR EACH ROW EXECUTE FUNCTION approval_subject_immutable();
