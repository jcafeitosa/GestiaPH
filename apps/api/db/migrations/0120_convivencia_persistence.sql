-- M25 convivencia: persistence of the case state machine (convivencia-policy.ts) in Postgres.
-- Tables: convivencia_case (header and state), convivencia_hearing (notice, committee act, appeal: one row per case),
-- convivencia_descargo (defence submissions, append-only), convivencia_event (audit trail, append-only),
-- convivencia_sanction (the decision row, written once, append-only; fines need an asamblea acta and a cap).
-- Every table: coproperty_id, ENABLE + FORCE RLS, policy <table>_tenant_isolation, minimum GRANTs to gestiaph_app.
-- Legal values are provisional: [RESOLVIDO-PROVISORIO, revisao juridica pendente]. Decisions D-2, D-5, D-7 follow the
-- spec recommendation: [DECIDIDO-CEO 2026-12-10, revogavel].
-- The due-process gate is also enforced here (trigger on convivencia_sanction): a decision row cannot exist without
-- a notice, a committee act, the descargos period closed, and a matching recommendation (defence in depth; the pure
-- rules in convivencia-policy.ts stay the first gate).
CREATE TABLE "convivencia_case" (
	"id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"country_code" char(2) NOT NULL,
	"affected_unit_id" uuid NOT NULL,
	"origin" text NOT NULL,
	"origin_ref" text,
	"type_code" text NOT NULL,
	"descargos_business_days" integer NOT NULL,
	"appeal_business_days" integer NOT NULL,
	"opened_at" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	"outcome" text,
	"version" integer NOT NULL,
	CONSTRAINT "convivencia_case_pkey" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "convivencia_case_origin_check" CHECK ("convivencia_case"."origin" in ('pqrs', 'porteria', 'incidente', 'manual', 'reserva')),
	CONSTRAINT "convivencia_case_origin_ref_check" CHECK ("convivencia_case"."origin" <> 'pqrs' OR "convivencia_case"."origin_ref" IS NOT NULL),
	CONSTRAINT "convivencia_case_status_check" CHECK ("convivencia_case"."status" in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')),
	CONSTRAINT "convivencia_case_outcome_check" CHECK ("convivencia_case"."outcome" is null or "convivencia_case"."outcome" in ('sanctioned', 'archived')),
	CONSTRAINT "convivencia_case_outcome_closed_check" CHECK (("convivencia_case"."status" = 'closed') = ("convivencia_case"."outcome" is not null)),
	CONSTRAINT "convivencia_case_terms_check" CHECK ("convivencia_case"."descargos_business_days" >= 1 AND "convivencia_case"."appeal_business_days" >= 1),
	CONSTRAINT "convivencia_case_version_check" CHECK ("convivencia_case"."version" >= 1),
	CONSTRAINT "convivencia_case_type_check" CHECK (length(btrim("convivencia_case"."type_code")) > 0)
);--> statement-breakpoint
ALTER TABLE "convivencia_case" ADD CONSTRAINT "convivencia_case_coproperty_id_coproperties_id_fk" FOREIGN KEY ("coproperty_id") REFERENCES "public"."coproperties"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convivencia_case" ADD CONSTRAINT "convivencia_case_affected_unit_fk" FOREIGN KEY ("affected_unit_id","coproperty_id") REFERENCES "public"."unit"("id","coproperty_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "convivencia_hearing" (
	"case_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"notice_delivered_at" timestamp with time zone,
	"notice_facts" text,
	"notice_norm" text,
	"descargos_deadline" timestamp with time zone,
	"committee_act_id" text,
	"committee_recorded_at" timestamp with time zone,
	"committee_recommendation" text,
	"appeal_filed_at" timestamp with time zone,
	"appeal_grounds" text,
	"appeal_resolution" text,
	CONSTRAINT "convivencia_hearing_pkey" PRIMARY KEY("coproperty_id","case_id"),
	CONSTRAINT "convivencia_hearing_notice_check" CHECK (("convivencia_hearing"."notice_delivered_at" IS NULL) = ("convivencia_hearing"."notice_facts" IS NULL) AND ("convivencia_hearing"."notice_delivered_at" IS NULL) = ("convivencia_hearing"."notice_norm" IS NULL) AND ("convivencia_hearing"."notice_delivered_at" IS NULL) = ("convivencia_hearing"."descargos_deadline" IS NULL)),
	CONSTRAINT "convivencia_hearing_committee_check" CHECK (("convivencia_hearing"."committee_act_id" IS NULL) = ("convivencia_hearing"."committee_recorded_at" IS NULL) AND ("convivencia_hearing"."committee_act_id" IS NULL) = ("convivencia_hearing"."committee_recommendation" IS NULL)),
	CONSTRAINT "convivencia_hearing_recommendation_check" CHECK ("convivencia_hearing"."committee_recommendation" is null or "convivencia_hearing"."committee_recommendation" in ('amonestacion', 'restriccion', 'multa', 'archive')),
	CONSTRAINT "convivencia_hearing_appeal_check" CHECK (("convivencia_hearing"."appeal_filed_at" IS NULL) = ("convivencia_hearing"."appeal_grounds" IS NULL)),
	CONSTRAINT "convivencia_hearing_resolution_check" CHECK ("convivencia_hearing"."appeal_resolution" is null or "convivencia_hearing"."appeal_resolution" in ('confirm', 'revoke'))
);--> statement-breakpoint
ALTER TABLE "convivencia_hearing" ADD CONSTRAINT "convivencia_hearing_case_fk" FOREIGN KEY ("coproperty_id","case_id") REFERENCES "public"."convivencia_case"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "convivencia_descargo" (
	"case_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	"text" text NOT NULL,
	"attachment_refs" jsonb NOT NULL DEFAULT '[]'::jsonb,
	CONSTRAINT "convivencia_descargo_pkey" PRIMARY KEY("coproperty_id","case_id","seq"),
	CONSTRAINT "convivencia_descargo_seq_check" CHECK ("convivencia_descargo"."seq" >= 1),
	CONSTRAINT "convivencia_descargo_text_check" CHECK (length(btrim("convivencia_descargo"."text")) > 0),
	CONSTRAINT "convivencia_descargo_refs_check" CHECK (jsonb_typeof("convivencia_descargo"."attachment_refs") = 'array')
);--> statement-breakpoint
ALTER TABLE "convivencia_descargo" ADD CONSTRAINT "convivencia_descargo_case_fk" FOREIGN KEY ("coproperty_id","case_id") REFERENCES "public"."convivencia_case"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "convivencia_sanction" (
	"case_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"motivation" text NOT NULL,
	"decided_at" timestamp with time zone NOT NULL,
	"notice_delivered_at" timestamp with time zone NOT NULL,
	"appeal_deadline" timestamp with time zone,
	"asamblea_acta_id" text,
	"amount_minor" bigint,
	"monthly_dues_minor" bigint,
	"fine_cap_monthly_dues" integer,
	CONSTRAINT "convivencia_sanction_pkey" PRIMARY KEY("coproperty_id","case_id"),
	CONSTRAINT "convivencia_sanction_kind_check" CHECK ("convivencia_sanction"."kind" in ('amonestacion', 'restriccion', 'multa', 'archive')),
	CONSTRAINT "convivencia_sanction_motivation_check" CHECK (length(btrim("convivencia_sanction"."motivation")) > 0),
	CONSTRAINT "convivencia_sanction_notice_order_check" CHECK ("convivencia_sanction"."notice_delivered_at" <= "convivencia_sanction"."decided_at"),
	CONSTRAINT "convivencia_sanction_appeal_check" CHECK (("convivencia_sanction"."kind" = 'archive') = ("convivencia_sanction"."appeal_deadline" IS NULL)),
	-- Fine: asamblea acta (D-7) and amount within the cap. A null cap fails closed: no fine is storable without it.
	CONSTRAINT "convivencia_sanction_fine_check" CHECK (
		"convivencia_sanction"."kind" <> 'multa' OR (
			"convivencia_sanction"."asamblea_acta_id" IS NOT NULL
			AND length(btrim("convivencia_sanction"."asamblea_acta_id")) > 0
			AND "convivencia_sanction"."amount_minor" > 0
			AND "convivencia_sanction"."monthly_dues_minor" > 0
			AND "convivencia_sanction"."fine_cap_monthly_dues" IS NOT NULL
			AND "convivencia_sanction"."fine_cap_monthly_dues" >= 1
			AND "convivencia_sanction"."amount_minor" <= "convivencia_sanction"."fine_cap_monthly_dues"::bigint * "convivencia_sanction"."monthly_dues_minor"
		)
	),
	CONSTRAINT "convivencia_sanction_non_fine_check" CHECK (
		"convivencia_sanction"."kind" = 'multa' OR (
			"convivencia_sanction"."amount_minor" IS NULL
			AND "convivencia_sanction"."monthly_dues_minor" IS NULL
			AND "convivencia_sanction"."asamblea_acta_id" IS NULL
		)
	)
);--> statement-breakpoint
ALTER TABLE "convivencia_sanction" ADD CONSTRAINT "convivencia_sanction_case_fk" FOREIGN KEY ("coproperty_id","case_id") REFERENCES "public"."convivencia_case"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE TABLE "convivencia_event" (
	"case_id" uuid NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"actor_role" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "convivencia_event_pkey" PRIMARY KEY("coproperty_id","case_id","seq"),
	CONSTRAINT "convivencia_event_seq_check" CHECK ("convivencia_event"."seq" >= 1),
	CONSTRAINT "convivencia_event_action_check" CHECK ("convivencia_event"."action" in ('open', 'notify', 'submit_descargos', 'record_committee', 'decide', 'appeal', 'resolve_appeal', 'close')),
	CONSTRAINT "convivencia_event_from_status_check" CHECK ("convivencia_event"."from_status" is null or "convivencia_event"."from_status" in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')),
	CONSTRAINT "convivencia_event_to_status_check" CHECK ("convivencia_event"."to_status" in ('reported', 'notified', 'committee_review', 'decided', 'appealed', 'closed')),
	CONSTRAINT "convivencia_event_actor_check" CHECK ("convivencia_event"."actor_role" in ('admin_ph', 'comite_miembro', 'comite_presidente', 'consejo', 'afectado', 'porteria'))
);--> statement-breakpoint
ALTER TABLE "convivencia_event" ADD CONSTRAINT "convivencia_event_case_fk" FOREIGN KEY ("coproperty_id","case_id") REFERENCES "public"."convivencia_case"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "convivencia_case" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_hearing" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_descargo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_sanction" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_event" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_case" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_hearing" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_descargo" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_sanction" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "convivencia_event" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "convivencia_case_tenant_isolation" ON "convivencia_case" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("convivencia_case"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("convivencia_case"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "convivencia_hearing_tenant_isolation" ON "convivencia_hearing" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("convivencia_hearing"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("convivencia_hearing"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "convivencia_descargo_tenant_isolation" ON "convivencia_descargo" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("convivencia_descargo"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("convivencia_descargo"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "convivencia_sanction_tenant_isolation" ON "convivencia_sanction" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("convivencia_sanction"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("convivencia_sanction"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "convivencia_event_tenant_isolation" ON "convivencia_event" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("convivencia_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("convivencia_event"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- Append-only: UPDATE and DELETE raise for every role, the owner included (same pattern as event_store, 0004).
CREATE OR REPLACE FUNCTION "convivencia_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'convivencia: % is append-only (% not allowed)', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "convivencia_descargo_append_only" BEFORE UPDATE OR DELETE ON "convivencia_descargo"
  FOR EACH ROW EXECUTE FUNCTION "convivencia_append_only"();--> statement-breakpoint
CREATE TRIGGER "convivencia_sanction_append_only" BEFORE UPDATE OR DELETE ON "convivencia_sanction"
  FOR EACH ROW EXECUTE FUNCTION "convivencia_append_only"();--> statement-breakpoint
CREATE TRIGGER "convivencia_event_append_only" BEFORE UPDATE OR DELETE ON "convivencia_event"
  FOR EACH ROW EXECUTE FUNCTION "convivencia_append_only"();--> statement-breakpoint
-- Due-process gate at the storage layer (mirrors dueProcessGaps in convivencia-policy.ts). Descargos are closed when
-- the decision falls after the deadline or the affected party has submitted (RN-8).
CREATE OR REPLACE FUNCTION "convivencia_sanction_due_process"() RETURNS trigger AS $$
DECLARE
  h "convivencia_hearing"%ROWTYPE;
BEGIN
  SELECT * INTO h FROM "convivencia_hearing"
    WHERE "coproperty_id" = NEW.coproperty_id AND "case_id" = NEW.case_id;
  IF NOT FOUND OR h.notice_delivered_at IS NULL THEN
    RAISE EXCEPTION 'due_process_incomplete: notice';
  END IF;
  IF h.committee_act_id IS NULL THEN
    RAISE EXCEPTION 'due_process_incomplete: committee_act';
  END IF;
  IF NEW.kind <> 'archive' AND NEW.kind <> h.committee_recommendation THEN
    RAISE EXCEPTION 'due_process_incomplete: recommendation_match';
  END IF;
  IF NOT (
    NEW.decided_at > h.descargos_deadline
    OR EXISTS (
      SELECT 1 FROM "convivencia_descargo" d
      WHERE d.coproperty_id = NEW.coproperty_id AND d.case_id = NEW.case_id
    )
  ) THEN
    RAISE EXCEPTION 'due_process_incomplete: descargos_period';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "convivencia_sanction_due_process_gate" BEFORE INSERT ON "convivencia_sanction"
  FOR EACH ROW EXECUTE FUNCTION "convivencia_sanction_due_process"();--> statement-breakpoint
-- Minimum grants. Case: status, outcome and version change through the optimistic replace only. Hearing: the
-- phase columns only. Descargo, sanction and event: insert and read; the triggers above forbid change.
GRANT SELECT, INSERT ON "convivencia_case" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("status", "outcome", "version") ON "convivencia_case" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "convivencia_hearing" TO gestiaph_app;--> statement-breakpoint
GRANT UPDATE ("notice_delivered_at", "notice_facts", "notice_norm", "descargos_deadline", "committee_act_id", "committee_recorded_at", "committee_recommendation", "appeal_filed_at", "appeal_grounds", "appeal_resolution") ON "convivencia_hearing" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "convivencia_descargo" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "convivencia_sanction" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "convivencia_event" TO gestiaph_app;
