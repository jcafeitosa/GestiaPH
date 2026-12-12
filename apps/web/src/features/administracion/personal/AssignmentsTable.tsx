import { useState } from "react";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateOnly } from "@/lib/format.ts";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { Button } from "@/ui/button.tsx";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table.tsx";
import type { StaffAssignmentDto, StaffRoleDto } from "@gestiaph/contracts/staff";
import { assignmentTone, canFinishAssignment, roleLabel, supervisorLabel, teamLabel, todayInBogota } from "./logic.ts";
import type { StaffRow } from "./api.ts";

const t = personalEs.detail.assignments;

type Props = {
  assignments: readonly StaffAssignmentDto[];
  staff: readonly StaffRow[];
  roles: readonly StaffRoleDto[];
  finishingId: string | null;
  onFinish: (assignment: StaffAssignmentDto) => void;
};

/** Assignments of one person, newest first. Finishing asks for confirmation inline. */
export function AssignmentsTable({ assignments, staff, roles, finishingId, onFinish }: Props) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const sorted = [...assignments].sort((a, b) => b.validFrom.localeCompare(a.validFrom));
  const today = todayInBogota();

  if (sorted.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">{t.emptyMessage}</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table>
        <TableCaption className="sr-only">{t.caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">{t.columns.team}</TableHead>
            <TableHead scope="col">{t.columns.role}</TableHead>
            <TableHead scope="col">{t.columns.supervisor}</TableHead>
            <TableHead scope="col">{t.columns.validFrom}</TableHead>
            <TableHead scope="col">{t.columns.validTo}</TableHead>
            <TableHead scope="col">{t.columns.status}</TableHead>
            <TableHead scope="col">{t.columns.action}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {sorted.map((assignment) => {
            const finishable = canFinishAssignment(assignment, today);
            const busy = finishingId === assignment.id;
            const confirming = confirmingId === assignment.id;
            return (
              <TableRow key={assignment.id}>
                <TableCell>{teamLabel(assignment.teamCode)}</TableCell>
                <TableCell>{roleLabel(roles, assignment.roleCode)}</TableCell>
                <TableCell>{supervisorLabel(staff, assignment.supervisorStaffId)}</TableCell>
                <TableCell>{formatDateOnly(assignment.validFrom)}</TableCell>
                <TableCell>{assignment.validTo ? formatDateOnly(assignment.validTo) : "—"}</TableCell>
                <TableCell>
                  <StatusBadge tone={assignmentTone(assignment.status)}>
                    {personalEs.assignmentStatus[assignment.status]}
                  </StatusBadge>
                </TableCell>
                <TableCell>
                  {!finishable ? (
                    <span className="text-sm text-muted-foreground">
                      {assignment.validTo ? personalEs.detail.ended : "—"}
                    </span>
                  ) : confirming ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm">{personalEs.detail.finishConfirm}</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          className="min-h-11 sm:min-h-8"
                          disabled={busy}
                          onClick={() => {
                            setConfirmingId(null);
                            onFinish(assignment);
                          }}
                        >
                          {busy ? personalEs.detail.finishing : personalEs.detail.finishConfirmYes}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-11 sm:min-h-8"
                          onClick={() => setConfirmingId(null)}
                        >
                          {personalEs.detail.finishCancel}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-11 sm:min-h-8"
                      disabled={busy}
                      onClick={() => setConfirmingId(assignment.id)}
                    >
                      {personalEs.detail.finish}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
