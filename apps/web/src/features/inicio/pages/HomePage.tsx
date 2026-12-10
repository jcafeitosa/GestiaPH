import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership, usePlatformOperator } from "@/auth/session.ts";
import { ApiError, errorMessage, shouldRetryQuery } from "@/api/client.ts";
import { fetchCouncilDashboardSummary } from "@/api/council.ts";
import { KpiCard, KpiGrid } from "@/components/app/Kpi.tsx";
import { visibleGroups } from "@/components/app/nav.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { esCO } from "@/locales/es-CO.ts";

const t = consejoEs.home;

export default function HomePage() {
  const copropertyId = useActiveCopropertyId();
  const { active } = useActiveMembership();
  const operator = usePlatformOperator().data === true;
  const areas = useMemo(
    () =>
      visibleGroups(active?.roles ?? [], operator)
        .filter((group) => group.id !== "general")
        .map((group) => ({ id: group.id, title: group.label, to: group.items[0].to, icon: group.items[0].icon })),
    [active?.roles, operator],
  );

  const summary = useQuery({
    queryKey: ["council", copropertyId, "dashboard-summary"],
    queryFn: fetchCouncilDashboardSummary,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
  const forbidden = summary.isError && summary.error instanceof ApiError && summary.error.status === 403;
  const notImplemented = summary.isError && summary.error instanceof ApiError && summary.error.status === 501;
  const widgets = summary.data?.widgets;

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.lead} />

      {widgets && (
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t.kpisTitle}</h2>
          <KpiGrid>
            <KpiCard label={consejoEs.resumen.kpiApprovals} hint={consejoEs.resumen.kpiApprovalsHint} value={String(widgets.pending_approvals_m36)} />
            <KpiCard label={consejoEs.resumen.kpiRendicion} hint={consejoEs.resumen.kpiRendicionHint} value={widgets.rendicion_period_open_m32 ?? consejoEs.sinDato} />
          </KpiGrid>
        </div>
      )}
      {notImplemented && (
        <Alert>
          <AlertDescription>{consejoEs.unavailable}</AlertDescription>
        </Alert>
      )}
      {summary.isError && !forbidden && !notImplemented && (
        <StateMessage
          variant="error"
          message={errorMessage(summary.error)}
          retryLabel={esCO.table.retry}
          onRetry={() => void summary.refetch()}
        />
      )}

      <nav aria-label={t.areasLabel} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {areas.map((area) => {
          const Icon = area.icon;
          return (
            <Link
              key={area.id}
              to={area.to}
              className="flex flex-col gap-3 rounded-xl border bg-card p-6 text-card-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <Icon aria-hidden="true" className="size-6 text-primary" />
              <span className="text-lg font-semibold">{area.title}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
