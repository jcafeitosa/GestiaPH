-- CEO decision 2026-12-10: staff updates its own work tasks. The assignee is the Better Auth user id (text).
-- Nullable: unassigned tasks stay visible to admin_ph and director, and staff cannot update them.
-- No foreign key: dev auth users (dev-store) are not rows in "user", and the column is only compared, never joined.
ALTER TABLE "work_task" ADD COLUMN "assignee_user_id" text;
-- work_task grants are per column (0013): gestiaph_app updates status only. The assignee is set by admin_ph
-- and director (handler check), so the column gets its own grant.
GRANT UPDATE ("assignee_user_id") ON "work_task" TO "gestiaph_app";
