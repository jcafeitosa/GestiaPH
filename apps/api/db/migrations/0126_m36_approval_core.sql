-- M36 core: the approval flow keeps its mode/order/quorum rule, votes keep their choice, the decision gets its
-- own record, and ApprovalRequest (RN-8) gets a table (#536, #538, #539, #546, #549).
-- `approval` is the spec's `approval_flow` under its historical name: M16/M51 (documents), M23 (patrimonio),
-- M26 (insurance), M53 (fraud) and M36 query it, and the per-act consumption tables store `approval_id`, so renaming
-- it would touch all those modules without functional gain (ADR-005 amendment, 2026-12-14). The vendor portal uses
-- its own `bid_opening_approvals` and is not affected. The flow metadata is added here instead.
-- `approval_record` is new (the decision), `approval_request` is new (agent exception, separate from the vote).
-- Every new table: coproperty_id, ENABLE + FORCE RLS, policy <table>_tenant_isolation TO gestiaph_app (rule C),
-- minimum GRANTs to gestiaph_app.
ALTER TABLE "approval" ADD COLUMN "mode" text DEFAULT 'DUAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "signature_order" text DEFAULT 'sequential' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "quorum_rule" jsonb;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "currency_code" char(3) DEFAULT 'COP' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "created_by" text;--> statement-breakpoint
ALTER TABLE "approval" ADD COLUMN "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "approval_vote" ADD COLUMN "vote" text DEFAULT 'approve' NOT NULL;--> statement-breakpoint
ALTER TABLE "approval_vote" ADD COLUMN "person_id" uuid;--> statement-breakpoint
ALTER TABLE "approval_vote" ADD COLUMN "ip_hash" char(64);--> statement-breakpoint
CREATE TABLE "approval_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_record_approval_unique" UNIQUE("coproperty_id","approval_id"),
	CONSTRAINT "approval_record_status_check" CHECK ("approval_record"."status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "approval_record_decided_check" CHECK (("approval_record"."status" = 'pending') = ("approval_record"."decided_at" is null))
);--> statement-breakpoint
ALTER TABLE "approval_record" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_record" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "approval_request" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"requested_by_agent_id" text,
	"owner_person_id" text NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" text NOT NULL,
	"mode" text DEFAULT 'DUAL' NOT NULL,
	"signature_order" text DEFAULT 'sequential' NOT NULL,
	"reason" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"due_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_request_coproperty_id_id_pk" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "approval_request_owner_check" CHECK (length(btrim("approval_request"."owner_person_id")) > 0),
	CONSTRAINT "approval_request_subject_type_check" CHECK ("approval_request"."subject_type" ~ '^[a-z][a-z_]*$'),
	CONSTRAINT "approval_request_subject_id_check" CHECK (length(btrim("approval_request"."subject_id")) > 0),
	CONSTRAINT "approval_request_mode_check" CHECK ("approval_request"."mode" in ('SINGLE', 'DUAL', 'TRIPLE', 'BOARD_ALL', 'BOARD_MAJORITY', 'BOARD_QUORUM')),
	CONSTRAINT "approval_request_signature_order_check" CHECK ("approval_request"."signature_order" in ('sequential', 'parallel', 'hybrid')),
	CONSTRAINT "approval_request_status_check" CHECK ("approval_request"."status" in ('pending', 'approved', 'rejected', 'expired'))
);--> statement-breakpoint
ALTER TABLE "approval_request" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_request" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "approval_record" ADD CONSTRAINT "approval_record_approval_fk" FOREIGN KEY ("coproperty_id","approval_id") REFERENCES "public"."approval"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "approval_request_owner_status_idx" ON "approval_request" USING btree ("owner_person_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "approval_vote_approval_person_unique" ON "approval_vote" USING btree ("coproperty_id","approval_id","person_id") WHERE "approval_vote"."person_id" is not null;--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_mode_check" CHECK ("approval"."mode" in ('SINGLE', 'DUAL', 'TRIPLE', 'BOARD_ALL', 'BOARD_MAJORITY', 'BOARD_QUORUM'));--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_signature_order_check" CHECK ("approval"."signature_order" in ('sequential', 'parallel', 'hybrid'));--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_currency_code_check" CHECK ("approval"."currency_code" ~ '^[A-Z]{3}$');--> statement-breakpoint
ALTER TABLE "approval" ADD CONSTRAINT "approval_decided_check" CHECK ("approval"."decided_at" is null or "approval"."status" <> 'pending');--> statement-breakpoint
ALTER TABLE "approval_vote" ADD CONSTRAINT "approval_vote_vote_check" CHECK ("approval_vote"."vote" in ('approve', 'reject', 'abstain'));--> statement-breakpoint
ALTER TABLE "approval_vote" ADD CONSTRAINT "approval_vote_ip_hash_check" CHECK ("approval_vote"."ip_hash" is null or "approval_vote"."ip_hash" ~ '^[0-9a-f]{64}$');--> statement-breakpoint
CREATE POLICY "approval_record_tenant_isolation" ON "approval_record" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("approval_record"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval_record"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "approval_request_tenant_isolation" ON "approval_request" AS PERMISSIVE FOR ALL TO "gestiaph_app" USING ("approval_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval_request"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "approval_record" TO gestiaph_app;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON "approval_request" TO gestiaph_app;--> statement-breakpoint
-- No backfill of approval_record for pre-existing approvals: this migration runs as the table owner under FORCE RLS
-- with no app.coproperty_id, so it cannot read approval rows. New approvals get their record at creation, and an
-- existing approval gets one when a vote closes it (upsert in castApprovalVote).
