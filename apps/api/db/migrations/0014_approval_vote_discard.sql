-- M36 RN-2 race fix: castApprovalVote discards a vote it inserted when the approval closed before the vote was counted.
-- approval_vote stays append-only for the app role (0012 grants SELECT, INSERT only). The discard runs as the table
-- owner, so it cannot rely on RLS: it deletes only the row whose id, coproperty and voter match the tenant GUCs set by
-- withTenantContext, and returns false for any other vote.
CREATE OR REPLACE FUNCTION "approval_vote_discard"(p_vote_id uuid)
RETURNS boolean
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH deleted AS (
    DELETE FROM approval_vote
    WHERE id = p_vote_id
      AND coproperty_id = nullif(current_setting('app.coproperty_id', true), '')::uuid
      AND voter_user_id = nullif(current_setting('app.user_id', true), '')
    RETURNING id
  )
  SELECT EXISTS (SELECT 1 FROM deleted);
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION "approval_vote_discard"(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "approval_vote_discard"(uuid) TO gestiaph_app;
