import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { formatCopMinor } from "@/lib/money.ts";
import { carteraEs } from "@/locales/es-CO/cartera.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { fetchMyAccount } from "../api.ts";
import type { AccountStatement } from "../api.ts";

type Charge = AccountStatement["charges"][number];

const t = carteraEs;

const columns: DataColumn<Charge>[] = [
  { id: "period", header: t.charges.period, cell: (row) => row.period.slice(0, 7) },
  { id: "concept", header: t.charges.concept, cell: (row) => <span className="font-medium">{row.concept}</span> },
  { id: "fund", header: t.charges.fund, cell: (row) => t.fundKinds[row.fund_kind] ?? row.fund_kind },
  { id: "due", header: t.charges.due, cell: (row) => row.due_date },
  { id: "status", header: t.charges.status, cell: (row) => t.status[row.status] ?? row.status },
  { id: "amount", header: t.charges.amount, cell: (row) => formatCopMinor(row.amount_minor) },
  { id: "paid", header: t.charges.paid, cell: (row) => formatCopMinor(row.paid_minor) },
  { id: "outstanding", header: t.charges.outstanding, cell: (row) => formatCopMinor(row.outstanding_minor) },
];

export default function MiCuentaPage() {
  const copropertyId = useActiveCopropertyId();
  const query = useQuery({
    queryKey: ["cartera", copropertyId, "my-account"],
    queryFn: fetchMyAccount,
    enabled: copropertyId !== null,
  });
  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const units = query.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      {forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" error={query.error} retryLabel={t.retry} onRetry={() => query.refetch()} />
      ) : null}

      {!forbidden && !query.isError && !query.isPending && units.length === 0 ? (
        <StateMessage variant="empty" message={t.noUnits} />
      ) : null}

      {!forbidden &&
        !query.isError &&
        units.map((unit) => (
          <Card key={unit.unit_id}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2">
                <span>{t.unit(unit.unit_id.slice(0, 8))}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {t.balance}: <strong className="text-foreground">{formatCopMinor(unit.balance_minor)}</strong>
                  {" · "}
                  {t.aging}: {t.agingLabels[unit.aging_status] ?? unit.aging_status}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                caption={t.charges.caption}
                columns={columns}
                rows={unit.charges}
                getRowId={(row) => row.id}
                isLoading={query.isPending}
                emptyMessage={t.empty}
              />
            </CardContent>
          </Card>
        ))}
    </div>
  );
}
