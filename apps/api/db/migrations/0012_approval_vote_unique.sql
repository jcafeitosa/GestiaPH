-- M36 RN-2 / T-3: one vote per (approval, voter). A repeated vote raises unique_violation (23505), mapped to 409 already_voted.
CREATE TABLE "approval_vote" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"coproperty_id" uuid NOT NULL,
	"approval_id" text NOT NULL,
	"voter_user_id" text NOT NULL,
	"voted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "approval_vote_approval_voter_unique" UNIQUE("coproperty_id","approval_id","voter_user_id")
);
--> statement-breakpoint
ALTER TABLE "approval_vote" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "approval_vote_tenant_isolation" ON "approval_vote" AS PERMISSIVE FOR ALL TO public USING ("approval_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid) WITH CHECK ("approval_vote"."coproperty_id" = nullif(current_setting('app.coproperty_id', true), '')::uuid);--> statement-breakpoint
GRANT SELECT, INSERT ON "approval_vote" TO gestiaph_app;
