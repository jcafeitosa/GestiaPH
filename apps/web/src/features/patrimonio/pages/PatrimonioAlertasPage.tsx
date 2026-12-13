import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { useAlerts, type AssetSummary } from "../api.ts";
import { AssetStatusBadge } from "../components/AssetStatusBadge.tsx";
import { can } from "../rules.ts";

const t = patrimonioEs;
const a = patrimonioEs.alerts;

const columns: DataColumn<AssetSummary>[] = [
  { id: "code", header: t.list.code, cell: (row) => <span className="font-mono text-xs">{row.assetCode}</span>, sortValue: (row) => row.assetCode },
  { id: "name", header: t.list.name, cell: (row) => row.name, sortValue: (row) => row.name },
  { id: "status", header: t.list.status, cell: (row) => <AssetStatusBadge status={row.status} /> },
  {
    id: "warranty",
    header: t.list.warranty,
    cell: (row) => (row.warrantyUntil ? formatDateOnly(row.warrantyUntil) : "—"),
    sortValue: (row) => row.warrantyUntil ?? "",
  },
];

export default function PatrimonioAlertasPage() {
  const { active, isPending, isError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const allowed = can(roles, "alerts");
  const alerts = useAlerts(allowed);

  if (isPending) {
    return <Skeleton className="h-64 w-full" />;
  }
  if (isError || active === null || !allowed) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={a.title} description={a.description} />
        <StateMessage variant="error" message={isError ? t.loadError : t.forbidden} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/patrimonio" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden className="size-4" />
        {t.detail.back}
      </Link>
      <PageHeader title={a.title} description={a.description} />

      {alerts.isError && <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={() => alerts.refetch()} />}

      {alerts.data && (
        <>
          <AlertSection title={a.warranty} hint={a.warrantyHint} rows={alerts.data.warranty} />
          <AlertSection title={a.recurring} hint={a.recurringHint} rows={alerts.data.recurringMaintenance} />
          <AlertSection title={a.outOfService} hint={a.outOfServiceHint} rows={alerts.data.outOfService} />
        </>
      )}
      {alerts.isPending && <Skeleton className="h-40 w-full" />}
    </div>
  );
}

function AlertSection({ title, hint, rows }: { title: string; hint: string; rows: AssetSummary[] }) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {title} <span className="text-sm font-normal text-muted-foreground">({rows.length})</span>
        </CardTitle>
        <CardDescription>{hint}</CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          caption={title}
          columns={columns}
          rows={rows}
          getRowId={(row) => row.id}
          getSearchText={(row) => `${row.assetCode} ${row.name}`}
          emptyMessage={a.empty}
          onRowClick={(row) => navigate(`/patrimonio/activos/${row.id}`)}
          dense
        />
      </CardContent>
    </Card>
  );
}
