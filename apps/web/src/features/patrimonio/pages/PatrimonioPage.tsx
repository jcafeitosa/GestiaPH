import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Plus } from "lucide-react";
import { errorMessage } from "@/api/client.ts";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { StatCard } from "@/components/app/dashboard/StatCard.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { fetchInventoryExport, useAssets, type Asset } from "../api.ts";
import { AssetFormDialog } from "../components/AssetFormDialog.tsx";
import { AssetStatusBadge } from "../components/AssetStatusBadge.tsx";
import { formatMinor } from "../format.ts";
import { ASSET_CATEGORIES, ASSET_STATUSES, can, type AssetCategory } from "../rules.ts";

const t = patrimonioEs;

const statusFilter: DataFilter<Asset> = {
  label: t.list.filterLabel,
  options: ASSET_STATUSES.map((value) => ({ value, label: t.statuses[value] })),
  getValue: (row) => row.status,
};

const baseColumns: DataColumn<Asset>[] = [
  { id: "code", header: t.list.code, cell: (row) => <span className="font-mono text-xs">{row.assetCode}</span>, sortValue: (row) => row.assetCode },
  { id: "name", header: t.list.name, cell: (row) => <span className="font-medium">{row.name}</span>, sortValue: (row) => row.name },
  { id: "category", header: t.list.category, cell: (row) => t.categories[row.category], sortValue: (row) => row.category },
  { id: "zone", header: t.list.zone, cell: (row) => row.locationZone, sortValue: (row) => row.locationZone },
  { id: "status", header: t.list.status, cell: (row) => <AssetStatusBadge status={row.status} /> },
  {
    id: "warranty",
    header: t.list.warranty,
    cell: (row) => (row.warrantyUntil ? formatDateOnly(row.warrantyUntil) : "—"),
    sortValue: (row) => row.warrantyUntil ?? "",
  },
];

const valueColumn: DataColumn<Asset> = {
  id: "value",
  header: t.list.value,
  cell: (row) =>
    row.value?.valueRefMinor != null ? (
      <span className="tabular-nums">
        {formatMinor(row.value.valueRefMinor)} <span className="text-xs text-muted-foreground">({t.value.badge})</span>
      </span>
    ) : (
      t.value.none
    ),
  sortValue: (row) => row.value?.valueRefMinor ?? 0,
};

export default function PatrimonioPage() {
  const navigate = useNavigate();
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const allowed = can(roles, "view");
  const [category, setCategory] = useState<AssetCategory | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const assets = useAssets({ category, enabled: allowed });

  if (membershipsPending) return <InventorySkeleton />;
  if (membershipsError || active === null || !allowed) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? t.loadError : t.forbidden} />
      </div>
    );
  }

  const canCreate = can(roles, "create");
  const canValue = can(roles, "value");
  const canExport = can(roles, "export");
  const canReport = can(roles, "report");
  const canAlerts = can(roles, "alerts");
  const items = assets.data?.items ?? [];
  const total = assets.data?.total ?? 0;
  const partial = total > items.length;
  const count = (status: Asset["status"]) => items.filter((a) => a.status === status).length;
  const columns = canValue ? [...baseColumns, valueColumn] : baseColumns;

  const onExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const payload = await fetchInventoryExport();
      const url = URL.createObjectURL(new Blob([payload.csv], { type: payload.contentType }));
      const link = document.createElement("a");
      link.href = url;
      link.download = payload.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <>
            {canAlerts && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/patrimonio/alertas")}>
                {t.actions.alerts}
              </Button>
            )}
            {canReport && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/patrimonio/reporte")}>
                {t.actions.report}
              </Button>
            )}
            {canExport && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={onExport} disabled={exporting}>
                <Download aria-hidden />
                {t.actions.export}
              </Button>
            )}
            {canCreate && (
              <Button type="button" className="min-h-11 sm:min-h-8" onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden />
                {t.actions.create}
              </Button>
            )}
          </>
        }
      />

      {exportError && (
        <Alert variant="destructive">
          <AlertDescription>{exportError}</AlertDescription>
        </Alert>
      )}

      {assets.isPending ? (
        <InventorySkeleton compact />
      ) : assets.isError ? (
        <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={() => assets.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label={t.kpi.total} value={String(total)} />
          <StatCard label={t.kpi.operational} value={String(count("operational"))} />
          <StatCard label={t.kpi.inMaintenance} value={String(count("in_maintenance"))} />
          <StatCard label={t.kpi.outOfService} value={String(count("out_of_service"))} />
        </div>
      )}
      {partial && <p className="text-xs text-muted-foreground">{t.list.partialNote(items.length)}</p>}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label htmlFor="patrimonio-category" className="text-sm font-medium">
          {t.list.categoryLabel}
        </label>
        <select
          id="patrimonio-category"
          className="min-h-11 rounded-md border border-input bg-background px-3 text-sm sm:min-h-8"
          value={category ?? ""}
          onChange={(e) => setCategory((e.target.value || null) as AssetCategory | null)}
        >
          <option value="">{t.list.allCategories}</option>
          {ASSET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t.categories[c]}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        title={t.list.caption}
        caption={t.list.caption}
        columns={columns}
        rows={assets.data?.items}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.assetCode} ${row.name} ${t.categories[row.category]} ${row.locationZone}`}
        filter={statusFilter}
        isLoading={assets.isPending}
        isError={false}
        emptyMessage={t.list.empty}
        onRowClick={(row) => navigate(`/patrimonio/activos/${row.id}`)}
        columnToggle
      />

      {canCreate && (
        <AssetFormDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          asset={null}
          onDone={(assetId) => {
            setCreateOpen(false);
            navigate(`/patrimonio/activos/${assetId}`);
          }}
        />
      )}
    </div>
  );
}

function InventorySkeleton({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      {!compact && <Skeleton className="h-10 w-64" />}
      <Card>
        <CardContent className="grid gap-3 pt-6">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
