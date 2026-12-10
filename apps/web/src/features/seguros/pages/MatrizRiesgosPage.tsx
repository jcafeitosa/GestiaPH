import { useState } from "react";
import { FilePlus2 } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { createRiskItem, segurosErrorMessage, updateRiskItem, useInvalidateSeguros, useRiskItems, type InsuranceRiskItem } from "../api.ts";
import { RiskItemDialog } from "../components/RiskItemDialog.tsx";
import { canReadRiskMatrix, canWriteInsurance } from "../rules.ts";

const t = segurosEs.risk;

/** Band for the score p x i (display only; the API stores the score). */
function scoreTone(score: number): "danger" | "warning" | "success" {
  if (score >= 15) return "danger";
  if (score >= 8) return "warning";
  return "success";
}

export default function MatrizRiesgosPage() {
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canWrite = canWriteInsurance(roles);
  const items = useRiskItems();
  const invalidate = useInvalidateSeguros();
  const [editing, setEditing] = useState<InsuranceRiskItem | "new" | null>(null);

  if (membershipsPending) return <Skeleton className="h-64 w-full" />;
  if (membershipsError || (active !== null && !canReadRiskMatrix(roles))) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? segurosEs.common.loadError : segurosEs.common.forbidden} />
      </div>
    );
  }

  const rows = items.data?.pages.flatMap((page) => page.items) ?? [];

  const columns: DataColumn<InsuranceRiskItem>[] = [
    { id: "area", header: t.table.area, cell: (row) => row.area, sortValue: (row) => row.area },
    { id: "risk", header: t.table.risk, cell: (row) => <span className="line-clamp-2 max-w-md">{row.riskDescription}</span> },
    { id: "probability", header: t.table.probability, cell: (row) => row.probability, sortValue: (row) => row.probability },
    { id: "impact", header: t.table.impact, cell: (row) => row.impact, sortValue: (row) => row.impact },
    {
      id: "score",
      header: t.table.score,
      cell: (row) => <StatusBadge tone={scoreTone(row.score)}>{row.score}</StatusBadge>,
      sortValue: (row) => row.score,
    },
    { id: "review", header: t.table.review, cell: (row) => formatDateOnly(row.reviewDueOn), sortValue: (row) => row.reviewDueOn },
    { id: "owner", header: t.table.owner, cell: (row) => row.ownerUserId },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canWrite ? (
            <Button type="button" className="min-h-11 sm:min-h-8" onClick={() => setEditing("new")}>
              <FilePlus2 aria-hidden />
              {t.newItem}
            </Button>
          ) : undefined
        }
      />
      <DataTable
        caption={t.table.caption}
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.area} ${row.riskDescription}`}
        isLoading={items.isPending}
        isError={items.isError}
        onRetry={() => items.refetch()}
        emptyMessage={t.table.empty}
        onRowClick={canWrite ? (row) => setEditing(row) : undefined}
        columnToggle
      />
      {items.hasNextPage && (
        <div className="text-center">
          <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" disabled={items.isFetchingNextPage} onClick={() => items.fetchNextPage()}>
            {segurosEs.common.loadMore}
          </Button>
        </div>
      )}
      {canWrite && (
        <RiskItemDialog
          open={editing !== null}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          item={editing && editing !== "new" ? editing : undefined}
          onSubmit={async (body) => {
            if (editing && editing !== "new") await updateRiskItem(editing.id, body);
            else await createRiskItem(body);
            setEditing(null);
            await invalidate();
          }}
        />
      )}
      {items.isError && !items.data && <StateMessage variant="error" message={segurosErrorMessage(items.error)} />}
    </div>
  );
}
