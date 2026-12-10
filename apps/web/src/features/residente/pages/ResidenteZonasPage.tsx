import { useQuery } from "@tanstack/react-query";
import { Building2, ShieldCheck } from "lucide-react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { KpiCard, KpiGrid } from "@/components/app/Kpi.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Alert, AlertDescription } from "@/ui/alert";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { fetchCommonAreas, type CommonArea } from "../api.ts";

const t = residenteEs.zonas;

const columns: DataColumn<CommonArea>[] = [
  { id: "name", header: t.table.name, cell: (row) => <span className="font-medium">{row.name}</span> },
  { id: "capacity", header: t.table.capacity, cell: (row) => row.max_occupancy },
  {
    id: "approval",
    header: t.table.approval,
    cell: (row) => (row.approval_mode === "auto" ? t.table.approvalAuto : t.table.approvalManual),
  },
];

export default function ResidenteZonasPage() {
  const copropertyId = useActiveCopropertyId();
  const query = useQuery({
    queryKey: ["residente", copropertyId, "common-areas"],
    queryFn: fetchCommonAreas,
    enabled: copropertyId !== null,
  });

  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const unavailable = query.error instanceof ApiError && query.error.status === 501;
  const areas = query.data;
  const manualCount = areas?.filter((area) => area.approval_mode === "manual").length ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      {unavailable ? (
        <Alert>
          <AlertDescription>{residenteEs.errors.unavailable}</AlertDescription>
        </Alert>
      ) : forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" message={errorMessage(query.error) || t.error} retryLabel={t.retry} onRetry={() => query.refetch()} />
      ) : null}

      {!unavailable && !forbidden && !query.isError ? (
        <>
          <KpiGrid>
            <KpiCard label={t.kpi.total} value={areas?.length ?? "—"} icon={Building2} />
            <KpiCard label={t.kpi.manual} value={manualCount} icon={ShieldCheck} />
          </KpiGrid>

          <DataTable
            caption={t.table.caption}
            columns={columns}
            rows={areas}
            getRowId={(row) => row.id}
            isLoading={query.isPending}
            emptyMessage={t.empty}
          />
        </>
      ) : null}
    </div>
  );
}
