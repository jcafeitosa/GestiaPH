-- M36: approvals move from the in-memory fixture to Postgres. votes_cast is not stored: it is the count of
-- approval_vote rows. The vote runs in one transaction that locks the approval row (SELECT ... FOR UPDATE), so
-- concurrent voters are serialized and the closing vote is decided under the lock. That makes the compensating
-- approval_vote_discard function (0014) unnecessary; it is dropped so no SECURITY DEFINER delete path remains.
CREATE TABLE "approval" (
	"id" text NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"title" text NOT NULL,
	"amount_cop" bigint,
	"quorum" text NOT NULL,
	"votes_required" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"module_ref" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_coproperty_id_id_pk" PRIMARY KEY("coproperty_id","id"),
	CONSTRAINT "approval_quorum_check" CHECK ("approval"."quorum" in ('double', 'triple', 'plenary')),
	CONSTRAINT "approval_votes_required_check" CHECK ("approval"."votes_required" > 0),
	CONSTRAINT "approval_status_check" CHECK ("approval"."status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "approval_module_ref_check" CHECK ("approval"."module_ref" in ('M36', 'M32', 'M10')),
	CONSTRAINT "approval_amount_check" CHECK ("approval"."amount_cop" is null or "approval"."amount_cop" >= 0)
);--> statement-breakpoint
ALTER TABLE "approval" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "approval_tenant_isolation" ON "approval" AS PERMISSIVE FOR ALL TO public USING ("approval"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
-- UPDATE is needed for status changes and for SELECT ... FOR UPDATE. No DELETE: approvals are never removed by the app.
GRANT SELECT, INSERT, UPDATE ON "approval" TO gestiaph_app;--> statement-breakpoint
-- Votes written before this migration referenced fixture approvals that never existed as rows (and voting answered 501
-- outside development). They cannot satisfy the new foreign key, so they are removed before it is added.
DELETE FROM "approval_vote" v WHERE NOT EXISTS (SELECT 1 FROM "approval" a WHERE a.coproperty_id = v.coproperty_id AND a.id = v.approval_id);--> statement-breakpoint
ALTER TABLE "approval_vote" ADD CONSTRAINT "approval_vote_approval_fk" FOREIGN KEY ("coproperty_id","approval_id") REFERENCES "public"."approval"("coproperty_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
DROP FUNCTION IF EXISTS "approval_vote_discard"(uuid);
