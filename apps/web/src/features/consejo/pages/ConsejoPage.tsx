import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { BarSeriesOption } from "echarts/charts";
import { ApiError, errorMessage, shouldRetryQuery } from "@/api/client.ts";
import { fetchCouncilDashboardSummary } from "@/api/council.ts";
import { fetchApprovals } from "@/api/governance.ts";
import { fetchObligations } from "@/api/operations.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { ChartCard } from "@/components/app/dashboard/ChartCard.tsx";
import { SectionCard } from "@/components/app/dashboard/shadcn/SectionCards.tsx";
import { DashboardGrid } from "@/components/app/dashboard/DashboardGrid.tsx";
import { countBy } from "@/components/app/dashboard/aggregate.ts";
import { EChart } from "@/components/app/charts/EChart.tsx";
import { barOptions, donutOptions } from "@/components/app/charts/presets.ts";
import type { ChartOption } from "@/components/app/charts/presets.ts";
import type { ChartTheme } from "@/components/app/charts/theme.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { formatDateOnly } from "@/lib/format.ts";
import { esCO } from "@/locales/es-CO.ts";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { consejoSections } from "../sections.ts";
import { VoteProgress } from "../components/VoteProgress.tsx";
import { dueStatus, daysUntil, monthLabel, todayInBogota } from "../obligation-dates.ts";
import type { Approval, Obligation } from "../api.ts";

const t = consejoEs.resumen;
const tAprob = consejoEs.aprobaciones;
const tObl = consejoEs.obligaciones;

const AREA_KEYS = ["SST", "DIAN", "SEGURO", "ASCENSOR", "LEGAL"] as const;
const APPROVAL_STATES = ["pending", "approved", "rejected"] as const;

function portalNivelLabel(nivel: string | null): string {
  if (nivel === null) return consejoEs.sinDato;
  return Object.hasOwn(t.portalNivel, nivel) ? t.portalNivel[nivel as keyof typeof t.portalNivel] : t.portalNivelUnknown;
}

function yesNo(value: boolean): string {
  return value ? consejoEs.si : consejoEs.no;
}

/** Bar chart where the peak month is primary and shows its value; other months are muted. */
function monthBarOptions(theme: ChartTheme, categories: string[], values: number[]): ChartOption {
  const base = barOptions(theme, { categories, values, name: t.monthsTitle });
  const peak = values.indexOf(Math.max(...values));
  const [series] = base.series as BarSeriesOption[];
  return {
    ...base,
    series: [
      {
        ...series,
        data: values.map((value, index) => ({
          value,
          itemStyle: { color: index === peak ? theme.primary : theme.mutedForeground },
          label: { show: index === peak, position: "top" },
        })),
      },
    ],
  };
}

export default function ConsejoPage() {
  const copropertyId = useActiveCopropertyId();
  const summary = useQuery({
    queryKey: ["council", copropertyId, "dashboard-summary"],
    queryFn: fetchCouncilDashboardSummary,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
  const approvals = useQuery({
    queryKey: ["governance", copropertyId, "approvals"],
    queryFn: fetchApprovals,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
  const obligations = useQuery({
    queryKey: ["obligations", copropertyId],
    queryFn: fetchObligations,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });

  const notImplemented = summary.isError && summary.error instanceof ApiError && summary.error.status === 501;
  const widgets = summary.data?.widgets;
  const approvalItems: Approval[] = approvals.data?.items ?? [];
  const obligationItems: Obligation[] = obligations.data?.items ?? [];
  const pendingApprovals = approvalItems.filter((row) => row.status === "pending");
  const signatureItems = obligationItems
    .filter((row) => row.council_signature_required)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const today = todayInBogota();

  const stateCounts = useMemo(() => countBy(approvalItems, (row) => row.status), [approvalItems]);
  const areaCounts = useMemo(() => countBy(obligationItems, (row) => row.area), [obligationItems]);
  const monthCounts = useMemo(
    () => [...countBy(obligationItems, (row) => row.due_date.slice(0, 7)).entries()].sort(([a], [b]) => a.localeCompare(b)),
    [obligationItems],
  );

  const statesOption = useCallback(
    (theme: ChartTheme) =>
      donutOptions(theme, {
        data: APPROVAL_STATES.map((state) => ({ name: tAprob.status[state], value: stateCounts.get(state) ?? 0 })),
      }),
    [stateCounts],
  );
  const areasOption = useCallback(
    (theme: ChartTheme) =>
      barOptions(theme, {
        categories: AREA_KEYS.map((area) => tObl.area[area]),
        values: AREA_KEYS.map((area) => areaCounts.get(area) ?? 0),
        name: t.areasTitle,
      }),
    [areaCounts],
  );
  const monthsOption = useCallback(
    (theme: ChartTheme) =>
      monthBarOptions(
        theme,
        monthCounts.map(([key]) => monthLabel(key)),
        monthCounts.map(([, count]) => count),
      ),
    [monthCounts],
  );

  const peakMonth = monthCounts.reduce<[string, number] | null>(
    (best, entry) => (best === null || entry[1] > best[1] ? entry : best),
    null,
  );

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <SectionTabs label={consejoEs.sectionsLabel} items={consejoSections} />

      {summary.isPending && <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>}
      {notImplemented && (
        <Alert>
          <AlertDescription>{consejoEs.unavailable}</AlertDescription>
        </Alert>
      )}
      {summary.isError && !notImplemented && (
        <StateMessage
          variant="error"
          message={errorMessage(summary.error)}
          retryLabel={esCO.table.retry}
          onRetry={() => void summary.refetch()}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SectionCard
          label={t.kpiApprovals}
          value={widgets ? String(widgets.pending_approvals_m36) : consejoEs.sinDato}
          hint={t.kpiApprovalsHint}
          loading={summary.isPending}
        />
        <SectionCard
          label={t.kpiRendicion}
          value={widgets?.rendicion_period_open_m32 ?? consejoEs.sinDato}
          hint={t.kpiRendicionHint}
          loading={summary.isPending}
        />
        <SectionCard
          label={t.kpiPrestacion}
          value={widgets ? yesNo(widgets.prestacion_administradora_pending) : consejoEs.sinDato}
          hint={t.kpiPrestacionHint}
          loading={summary.isPending}
        />
        <SectionCard
          label={t.kpiPortal}
          value={widgets ? portalNivelLabel(widgets.portal_transparencia_nivel) : consejoEs.sinDato}
          hint={t.kpiPortalHint}
          loading={summary.isPending}
        />
      </div>

      <DashboardGrid>
        <ChartCard
          title={t.quorumTitle}
          description={t.quorumDescription}
          status={approvals.isPending ? "loading" : approvals.isError ? "error" : pendingApprovals.length === 0 ? "empty" : "ready"}
          emptyMessage={t.quorumEmpty}
          errorMessage={approvals.isError ? errorMessage(approvals.error) : undefined}
          onRetry={() => void approvals.refetch()}
        >
          <ul className="flex flex-col gap-4">
            {pendingApprovals.map((row) => (
              <li key={row.id} className="flex flex-col gap-1">
                <span className="text-sm font-medium">{row.title}</span>
                <VoteProgress title={row.title} cast={row.votes_cast} required={row.votes_required} />
              </li>
            ))}
          </ul>
        </ChartCard>

        <ChartCard
          title={t.statesTitle}
          description={t.statesDescription}
          status={approvals.isPending ? "loading" : approvals.isError ? "error" : approvalItems.length === 0 ? "empty" : "ready"}
          emptyMessage={t.noData}
          errorMessage={approvals.isError ? errorMessage(approvals.error) : undefined}
          onRetry={() => void approvals.refetch()}
        >
          <EChart
            option={statesOption}
            aria-label={t.statesTitle}
            table={{
              caption: t.statesTitle,
              headers: [tAprob.colStatus, consejoEs.cantidad],
              rows: APPROVAL_STATES.map((state) => [tAprob.status[state], String(stateCounts.get(state) ?? 0)]),
            }}
          />
        </ChartCard>

        <ChartCard
          title={t.areasTitle}
          description={t.areasDescription}
          status={obligations.isPending ? "loading" : obligations.isError ? "error" : obligationItems.length === 0 ? "empty" : "ready"}
          emptyMessage={t.noData}
          errorMessage={obligations.isError ? errorMessage(obligations.error) : undefined}
          onRetry={() => void obligations.refetch()}
        >
          <EChart
            option={areasOption}
            aria-label={t.areasTitle}
            table={{
              caption: t.areasTitle,
              headers: [tObl.colArea, consejoEs.cantidad],
              rows: AREA_KEYS.map((area) => [tObl.area[area], String(areaCounts.get(area) ?? 0)]),
            }}
          />
        </ChartCard>

        <ChartCard
          title={t.monthsTitle}
          description={peakMonth ? t.peakMonth(monthLabel(peakMonth[0]), peakMonth[1]) : t.monthsDescription}
          status={obligations.isPending ? "loading" : obligations.isError ? "error" : monthCounts.length === 0 ? "empty" : "ready"}
          emptyMessage={t.noData}
          errorMessage={obligations.isError ? errorMessage(obligations.error) : undefined}
          onRetry={() => void obligations.refetch()}
        >
          <EChart
            option={monthsOption}
            aria-label={t.monthsTitle}
            table={{
              caption: t.monthsTitle,
              headers: [tObl.colDue, consejoEs.cantidad],
              rows: monthCounts.map(([key, count]) => [monthLabel(key), String(count)]),
            }}
          />
        </ChartCard>

        <ChartCard
          title={t.signatureTitle}
          description={t.signatureDescription}
          status={obligations.isPending ? "loading" : obligations.isError ? "error" : signatureItems.length === 0 ? "empty" : "ready"}
          emptyMessage={t.signatureEmpty}
          errorMessage={obligations.isError ? errorMessage(obligations.error) : undefined}
          onRetry={() => void obligations.refetch()}
          className="xl:col-span-2"
        >
          <ul className="flex flex-col divide-y divide-border">
            {signatureItems.map((row) => {
              const status = dueStatus(daysUntil(today, row.due_date));
              return (
                <li key={row.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{row.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {tObl.area[row.area]} · {formatDateOnly(row.due_date)}
                    </span>
                  </div>
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </li>
              );
            })}
          </ul>
        </ChartCard>
      </DashboardGrid>
    </section>
  );
}
