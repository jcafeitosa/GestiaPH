// M36 single-use consumption, Postgres adapter for ApprovalConsumptionStore (consumption.ts).
// Runs inside the caller's transaction, the same one that writes the act the approval authorizes. The approval row is
// locked FOR UPDATE, so two consumers serialize; the domain check then decides, and the UNIQUE(coproperty_id, approval_id)
// on approval_consumption is the backstop if anything bypasses the lock. A unique violation maps to approval_already_consumed.
import { sql } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";
import {
  type ApprovalConsumptionStore,
  type ApprovalForConsumption,
  assertApprovalConsumable,
  assertSubjectRef,
  type ConsumeApprovalInput,
} from "./consumption.ts";
import { DomainError } from "./domain.ts";

type ApprovalRow = {
  id: string;
  coproperty_id: string;
  status: string;
  subject_type: string | null;
  subject_id: string | null;
};

type ConsumptionRow = { consumed_at: Date };

/** Pg error code for unique_violation, found on the error or on the wrapped driver cause (drizzle wraps errors). */
function isUniqueViolation(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code ?? (e as { cause?: { code?: string } } | null)?.cause?.code;
  return code === "23505";
}

export const approvalConsumptionStore: ApprovalConsumptionStore = {
  async consumeApproval(tx: DbTx, input: ConsumeApprovalInput) {
    // Validate the act's subject before touching the row: an empty subject must never match an approval without one.
    assertSubjectRef({ subjectType: input.subjectType, subjectId: input.subjectId });
    const rows = await tx.execute<ApprovalRow>(sql`
      select id, coproperty_id, status, subject_type, subject_id
        from approval
       where coproperty_id = ${input.copropertyId}::uuid and id = ${input.approvalId}
       for update`);
    const row = rows[0] ?? null;
    let approval: ApprovalForConsumption | null = null;
    if (row !== null) {
      const [prior] = await tx.execute<ConsumptionRow>(sql`
        select consumed_at from approval_consumption
         where coproperty_id = ${input.copropertyId}::uuid and approval_id = ${input.approvalId}`);
      approval = {
        id: row.id,
        copropertyId: row.coproperty_id,
        status: row.status as ApprovalForConsumption["status"],
        // An approval without a subject cannot be bound to an act, so it never matches one.
        subjectType: row.subject_type ?? "",
        subjectId: row.subject_id ?? "",
        consumedAt: prior ? prior.consumed_at : null,
      };
    }
    assertApprovalConsumable(approval, input);

    // The consumer is the session's user (app.user_id), never a caller-supplied value: the record is who consumed it.
    const [session] = await tx.execute<{ user_id: string | null }>(
      sql`select nullif(current_setting('app.user_id', true), '') as user_id`,
    );
    const consumedBy = session?.user_id ?? null;
    if (consumedBy === null) throw new DomainError("consumer_required", "A session user is required to consume");

    try {
      const [inserted] = await tx.execute<ConsumptionRow>(sql`
        insert into approval_consumption (coproperty_id, approval_id, subject_type, subject_id, consumed_by)
        values (${input.copropertyId}::uuid, ${input.approvalId}, ${input.subjectType}, ${input.subjectId}, ${consumedBy})
        returning consumed_at`);
      if (!inserted) throw new Error("approval_consumption insert returned no row");
      return { approvalId: input.approvalId, consumedAt: inserted.consumed_at };
    } catch (e) {
      if (isUniqueViolation(e)) {
        throw new DomainError("approval_already_consumed", "Approval was already consumed");
      }
      throw e;
    }
  },
};
