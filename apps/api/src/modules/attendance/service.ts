// M39 time entries (capacidad 1). Every call runs in withTenantContext, so RLS limits rows to the caller's coproperty.
// The write locks the staff row (FOR UPDATE) so two taps cannot both read the same last kind and both insert an entry.
// The server clock sets occurred_at (RN-1). The table is append-only: no UPDATE or DELETE is granted.
import { and, desc, eq } from "drizzle-orm";
import type { AttendanceSource, CreateTimeEntryBody, TimeEntryDto } from "@gestiaph/contracts/attendance";
import { staffMembers, timeEntries } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import type { tenantErrors } from "../../tenant/errors.ts";
import { nextKindFor, requireHumanEmployment } from "./rules.ts";

export type AttendanceErrorKey = Extract<
  keyof typeof tenantErrors,
  "staffMemberNotFound" | "staffMemberInactive" | "humanOnlyAction"
>;

export class AttendanceDomainError extends Error {
  constructor(readonly key: AttendanceErrorKey) {
    super(`attendance domain refusal: ${key}`);
    this.name = "AttendanceDomainError";
  }
}

type Row = typeof timeEntries.$inferSelect;

export function toTimeEntryDto(row: Row): TimeEntryDto {
  return {
    id: row.id,
    coproperty_id: row.copropertyId,
    staff_member_id: row.staffMemberId,
    kind: row.kind as TimeEntryDto["kind"],
    occurred_at: row.occurredAt.toISOString(),
    source: row.source as AttendanceSource,
    device_id: row.deviceId,
    vendor_event_id: row.vendorEventId,
    correction_of: row.correctionOf,
    country_code: row.countryCode,
  };
}

/** Records the caller's own entry or exit. The kind is decided here, never by the client. */
export function recordTimeEntry(ctx: TenantContext, body: CreateTimeEntryBody): Promise<TimeEntryDto> {
  return withTenantContext(ctx, async (tx) => {
    const [member] = await tx
      .select()
      .from(staffMembers)
      .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, ctx.userId)))
      .for("update");
    if (!member) throw new AttendanceDomainError("staffMemberNotFound");
    if (!member.active) throw new AttendanceDomainError("staffMemberInactive");
    const human = requireHumanEmployment(member.employment);
    if (!human.ok) throw new AttendanceDomainError("humanOnlyAction");

    const [last] = await tx
      .select({ kind: timeEntries.kind })
      .from(timeEntries)
      .where(and(eq(timeEntries.copropertyId, ctx.copropertyId), eq(timeEntries.staffMemberId, member.id)))
      .orderBy(desc(timeEntries.occurredAt))
      .limit(1);
    const next = nextKindFor((last?.kind as "entry" | "exit" | undefined) ?? null);
    if (!next.ok || next.value === undefined) throw new AttendanceDomainError("humanOnlyAction");

    const [row] = await tx
      .insert(timeEntries)
      .values({
        copropertyId: ctx.copropertyId,
        staffMemberId: member.id,
        kind: next.value,
        source: body.source,
        deviceId: body.device_id ?? null,
        countryCode: "CO",
      })
      .returning();
    if (!row) throw new Error("time entry insert returned no row");
    return toTimeEntryDto(row);
  });
}

/** The caller's own entries, newest first. Other people's entries are hidden by RLS and by the staff filter. */
export function listOwnTimeEntries(ctx: TenantContext): Promise<TimeEntryDto[]> {
  return withTenantContext(ctx, async (tx) => {
    const [member] = await tx
      .select({ id: staffMembers.id })
      .from(staffMembers)
      .where(and(eq(staffMembers.copropertyId, ctx.copropertyId), eq(staffMembers.userId, ctx.userId)));
    if (!member) return [];
    const rows = await tx
      .select()
      .from(timeEntries)
      .where(and(eq(timeEntries.copropertyId, ctx.copropertyId), eq(timeEntries.staffMemberId, member.id)))
      .orderBy(desc(timeEntries.occurredAt))
      .limit(100);
    return rows.map(toTimeEntryDto);
  });
}
