import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Button } from "@/ui/button.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { personalEs } from "@/locales/es-CO/personal.ts";
import { useStaffCatalog, useStaffList } from "../api.ts";
import { StaffTable } from "../StaffTable.tsx";
import { toListItem, todayInBogota } from "../logic.ts";

const t = personalEs;

export default function PersonalListPage() {
  const staff = useStaffList();
  const catalog = useStaffCatalog();
  const rows = useMemo(() => staff.data?.items ?? [], [staff.data]);
  const today = todayInBogota();
  const roles = catalog.data?.roles ?? [];

  const items = useMemo(
    () => rows.map((row) => toListItem(row, rows, roles, today)),
    [rows, roles, today],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <Button asChild className="min-h-11 sm:min-h-8">
            <Link to="/admin/personal/nuevo">
              <Plus aria-hidden="true" />
              {t.list.add}
            </Link>
          </Button>
        }
      />

      {staff.isPending ? (
        <div className="space-y-3" role="status" aria-label={t.common.loading}>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : staff.isError ? (
        <StateMessage
          variant="error"
          message={staff.error instanceof ApiError && staff.error.status === 403 ? t.common.forbidden : t.common.loadError}
          retryLabel={t.common.retry}
          onRetry={() => void staff.refetch()}
        />
      ) : items.length === 0 ? (
        <StateMessage variant="empty" message={t.list.emptyMessage} />
      ) : (
        <StaffTable items={items} />
      )}

      {catalog.isError ? (
        <StateMessage variant="error" message={t.common.teamsError} retryLabel={t.common.retry} onRetry={() => void catalog.refetch()} />
      ) : null}
    </div>
  );
}
