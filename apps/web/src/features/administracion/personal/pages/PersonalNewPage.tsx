import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, errorMessage } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { useCreateStaff, useStaffCatalog, useStaffList } from "../api.ts";
import { StaffForm } from "../StaffForm.tsx";
import { buildCreateStaffInput, type NewStaffValues } from "../logic.ts";

const t = personalEs;

export default function PersonalNewPage() {
  const navigate = useNavigate();
  const catalog = useStaffCatalog();
  const staff = useStaffList();
  const createStaff = useCreateStaff();
  const [failure, setFailure] = useState<string | null>(null);

  async function handleSubmit(values: NewStaffValues) {
    setFailure(null);
    try {
      const created = await createStaff.mutateAsync(buildCreateStaffInput(values));
      navigate(`/admin/personal/${encodeURIComponent(created.staff.id)}`);
    } catch (err) {
      setFailure(err instanceof ApiError && err.status === 403 ? t.common.forbidden : errorMessage(err));
    }
  }

  const teams = catalog.data?.teams ?? [];
  const roles = catalog.data?.roles ?? [];
  const supervisors = (staff.data?.items ?? []).filter((person) => person.active).map(({ id, fullName }) => ({ id, fullName }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.form.title} description={t.form.description} />
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t.form.title}</CardTitle>
          <CardDescription>{t.form.description}</CardDescription>
        </CardHeader>
        <CardContent>
          {catalog.isPending ? (
            <div className="space-y-3" role="status" aria-label={t.common.loading}>
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : catalog.isError ? (
            <StateMessage
              variant="error"
              message={t.common.teamsError}
              retryLabel={t.common.retry}
              onRetry={() => void catalog.refetch()}
            />
          ) : teams.length === 0 || roles.length === 0 ? (
            <StateMessage variant="empty" message={t.noTeamsOrRoles} />
          ) : (
            <StaffForm
              teams={teams}
              roles={roles}
              supervisors={supervisors}
              pending={createStaff.isPending}
              failure={failure}
              onSubmit={(values) => void handleSubmit(values)}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
