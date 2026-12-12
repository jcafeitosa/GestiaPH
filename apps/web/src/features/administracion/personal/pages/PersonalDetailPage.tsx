import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateOnly } from "@/lib/format.ts";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import type { StaffAssignmentDto } from "@gestiaph/contracts/staff";
import { useEndAssignment, useStaffCatalog, useStaffList } from "../api.ts";
import { AssignmentsTable } from "../AssignmentsTable.tsx";
import { currentAssignment, documentTypeLabel, roleLabel, teamLabel, todayInBogota } from "../logic.ts";

const t = personalEs;

export default function PersonalDetailPage() {
  const { id = "" } = useParams();
  const staff = useStaffList();
  const catalog = useStaffCatalog();
  const endAssignment = useEndAssignment();

  const member = staff.data?.items.find((row) => row.id === id) ?? null;
  const rows = useMemo(() => staff.data?.items ?? [], [staff.data]);
  const roles = catalog.data?.roles ?? [];
  const today = todayInBogota();
  const vigente = member ? currentAssignment(member.assignments, today) : null;

  const finishingId = endAssignment.isPending ? endAssignment.variables.assignment.id : null;

  const handleFinish = (assignment: StaffAssignmentDto) => {
    endAssignment.mutate({ staffId: id, assignment, validTo: today });
  };

  const failureMessage = endAssignment.isError
    ? endAssignment.error instanceof ApiError && endAssignment.error.status === 403
      ? t.common.forbidden
      : t.detail.finishError
    : null;

  const backLink = (
    <Link
      to="/admin/personal"
      className="inline-flex min-h-11 items-center gap-2 text-sm text-primary underline-offset-4 hover:underline sm:min-h-8"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {t.detail.back}
    </Link>
  );

  if (staff.isPending) {
    return (
      <div className="flex flex-col gap-6" role="status" aria-label={t.common.loading}>
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (staff.isError) {
    return (
      <div className="flex flex-col gap-6">
        {backLink}
        <StateMessage
          variant="error"
          message={staff.error instanceof ApiError && staff.error.status === 403 ? t.common.forbidden : t.common.loadError}
          retryLabel={t.common.retry}
          onRetry={() => void staff.refetch()}
        />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="flex flex-col gap-6">
        {backLink}
        <StateMessage variant="empty" message={t.common.notFound} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {backLink}
      <PageHeader
        title={member.fullName}
        description={vigente ? `${teamLabel(vigente.teamCode)} · ${roleLabel(roles, vigente.roleCode)}` : t.noAssignment}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t.detail.sectionTitle}</CardTitle>
          <CardDescription>{t.detail.fields.person}</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">{t.detail.fields.employment}</dt>
              <dd className="font-medium">{t.employment[member.employment]}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.detail.fields.country}</dt>
              <dd className="font-medium">{member.countryCode}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.detail.fields.document}</dt>
              <dd className="font-medium">
                {member.documentType && member.documentMasked
                  ? `${documentTypeLabel(member.documentType)} ${member.documentMasked}`
                  : t.noDocument}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t.detail.fields.currentRole}</dt>
              <dd className="font-medium">
                {vigente ? (
                  <StatusBadge tone="success">{roleLabel(roles, vigente.roleCode)}</StatusBadge>
                ) : (
                  t.noAssignment
                )}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">
            {member.active ? t.detail.personActive : t.detail.personInactive}
            {vigente ? ` · ${formatDateOnly(vigente.validFrom)}` : ""}
          </p>
        </CardContent>
      </Card>

      <section aria-labelledby="personal-assignments-title" className="flex flex-col gap-4">
        <div>
          <h2 id="personal-assignments-title" className="text-lg font-semibold tracking-tight">
            {t.detail.assignments.title}
          </h2>
          <p className="text-sm text-muted-foreground">{t.detail.assignments.description}</p>
        </div>
        {failureMessage ? <StateMessage variant="error" message={failureMessage} /> : null}
        {endAssignment.isSuccess ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t.detail.finished}
          </p>
        ) : null}
        {catalog.isError ? (
          <StateMessage variant="error" message={t.common.teamsError} retryLabel={t.common.retry} onRetry={() => void catalog.refetch()} />
        ) : (
          <AssignmentsTable
            assignments={member.assignments}
            staff={rows}
            roles={roles}
            finishingId={finishingId}
            onFinish={handleFinish}
          />
        )}
      </section>
    </div>
  );
}
