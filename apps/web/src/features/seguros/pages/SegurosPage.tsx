import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, FilePlus2, ShieldAlert, Siren } from "lucide-react";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { StatCard } from "@/components/app/dashboard/StatCard.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { createPolicy, segurosErrorMessage, useInvalidateSeguros, usePolicies, type InsurancePolicy } from "../api.ts";
import { PolicyFormDialog } from "../components/PolicyDialogs.tsx";
import { POLICY_KINDS_CO, POLICY_STATES, canReadPolicies, canWriteInsurance, policyStateTone, type PolicyState } from "../rules.ts";

const t = segurosEs.list;
const policyKindLabels: Record<string, string> = {
  todo_riesgo: "Todo riesgo",
  responsabilidad_civil: "Responsabilidad civil",
  ascensor: "Ascensor",
  directores_administradores: "Directores y administradores",
  otros: "Otros",
};

const stateFilter: DataFilter<InsurancePolicy> = {
  label: t.table.filterLabel,
  options: POLICY_STATES.map((value) => ({ value, label: segurosEs.states[value] })),
  getValue: (row) => row.state,
};

const columns: DataColumn<InsurancePolicy>[] = [
  {
    id: "insurer",
    header: t.table.insurer,
    cell: (row) => (
      <span>
        <span className="block font-medium">{row.insurerName}</span>
        <span className="block text-xs text-muted-foreground">{row.policyNumber}</span>
      </span>
    ),
    sortValue: (row) => row.insurerName,
  },
  { id: "kind", header: t.table.kind, cell: (row) => policyKindLabels[row.policyKind] ?? row.policyKind },
  {
    id: "period",
    header: t.table.period,
    cell: (row) => `${formatDateOnly(row.startDate)} – ${formatDateOnly(row.endDate)}`,
    sortValue: (row) => row.endDate,
  },
  {
    id: "state",
    header: t.table.state,
    cell: (row) => <StatusBadge tone={policyStateTone(row.state)}>{segurosEs.states[row.state]}</StatusBadge>,
    sortValue: (row) => row.state,
  },
  {
    id: "days",
    header: t.table.daysToEnd,
    cell: (row) => (row.status === "cancelada" || row.status === "renovada" ? segurosEs.common.notAvailable : segurosEs.common.days(row.daysToEnd)),
    sortValue: (row) => row.daysToEnd,
  },
  {
    id: "premium",
    header: t.table.premium,
    cell: (row) => <span className="tabular-nums">{segurosEs.format.cop(row.premiumMinor)}</span>,
    sortValue: (row) => row.premiumMinor,
  },
];

export default function SegurosPage() {
  const navigate = useNavigate();
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canWrite = canWriteInsurance(roles);
  const [createOpen, setCreateOpen] = useState(false);
  const policies = usePolicies();
  const invalidate = useInvalidateSeguros();

  if (membershipsPending) return <Skeleton className="h-64 w-full" />;
  if (membershipsError || (active !== null && !canReadPolicies(roles))) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? segurosEs.common.loadError : segurosEs.common.forbidden} />
      </div>
    );
  }

  const rows = policies.data?.pages.flatMap((page) => page.items) ?? [];
  const exhausted = !policies.hasNextPage;
  const count = (state: PolicyState) => rows.filter((row) => row.state === state).length;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          <>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/seguros/siniestros")}>
              <Siren aria-hidden />
              {t.claimsLink}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/seguros/matriz-riesgos")}>
              <ClipboardList aria-hidden />
              {t.riskLink}
            </Button>
            {canWrite && (
              <Button type="button" className="min-h-11 sm:min-h-8" onClick={() => setCreateOpen(true)}>
                <FilePlus2 aria-hidden />
                {t.newPolicy}
              </Button>
            )}
          </>
        }
      />

      {policies.data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label={t.kpis.vigentes} value={String(exhausted ? count("vigente") : "–")} />
          <StatCard label={t.kpis.porVencer} value={String(exhausted ? count("por_vencer") : "–")} />
          <StatCard label={t.kpis.vencidas} value={String(exhausted ? count("vencida") : "–")} />
          <StatCard label={t.kpis.total} value={String(exhausted ? rows.length : "–")} hint={exhausted ? undefined : segurosEs.common.loadMore} />
        </div>
      )}

      <div className="min-w-0">
        <DataTable
          title={t.title}
          caption={t.table.caption}
          columns={columns}
          rows={rows}
          getRowId={(row) => row.id}
          getSearchText={(row) => `${row.insurerName} ${row.policyNumber}`}
          filter={stateFilter}
          isLoading={policies.isPending}
          isError={policies.isError}
          onRetry={() => policies.refetch()}
          emptyMessage={t.table.empty}
          onRowClick={(row) => navigate(`/seguros/${row.id}`)}
          columnToggle
        />
        {policies.hasNextPage && (
          <div className="pt-4 text-center">
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" disabled={policies.isFetchingNextPage} onClick={() => policies.fetchNextPage()}>
              {segurosEs.common.loadMore}
            </Button>
          </div>
        )}
      </div>

      {canWrite && (
        <PolicyFormDialog
          mode="create"
          open={createOpen}
          onOpenChange={setCreateOpen}
          kinds={POLICY_KINDS_CO}
          onSubmit={async (body, _approval, idempotencyKey) => {
            const { policy } = await createPolicy(body, idempotencyKey);
            setCreateOpen(false);
            await invalidate();
            navigate(`/seguros/${policy.id}`);
          }}
        />
      )}
      {!policies.data && policies.isError && <StateMessage variant="error" message={segurosErrorMessage(policies.error)} />}
    </div>
  );
}
