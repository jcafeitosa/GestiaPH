import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, FileCheck, Globe, UserCheck } from "lucide-react";
import { ApiError, errorMessage, shouldRetryQuery } from "@/api/client.ts";
import { fetchCouncilDashboardSummary } from "@/api/council.ts";
import { KpiCard, KpiGrid } from "@/components/app/Kpi.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { esCO } from "@/locales/es-CO.ts";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { consejoSections } from "../sections.ts";

const t = consejoEs.resumen;

function portalNivelLabel(nivel: string | null): string {
  if (nivel === null) return consejoEs.sinDato;
  return Object.hasOwn(t.portalNivel, nivel) ? t.portalNivel[nivel as keyof typeof t.portalNivel] : t.portalNivelUnknown;
}

export default function ConsejoPage() {
  const summary = useQuery({
    queryKey: ["council", "dashboard-summary"],
    queryFn: fetchCouncilDashboardSummary,
    retry: shouldRetryQuery,
  });
  const notImplemented = summary.isError && summary.error instanceof ApiError && summary.error.status === 501;
  const widgets = summary.data?.widgets;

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

      {widgets && (
        <KpiGrid>
          <KpiCard
            label={t.kpiApprovals}
            hint={t.kpiApprovalsHint}
            icon={ClipboardCheck}
            value={String(widgets.pending_approvals_m36)}
          />
          <KpiCard
            label={t.kpiRendicion}
            hint={t.kpiRendicionHint}
            icon={FileCheck}
            value={widgets.rendicion_period_open_m32 ?? consejoEs.sinDato}
          />
          <KpiCard
            label={t.kpiPrestacion}
            hint={t.kpiPrestacionHint}
            icon={UserCheck}
            value={widgets.prestacion_administradora_pending ? consejoEs.si : consejoEs.no}
          />
          <KpiCard
            label={t.kpiPortal}
            hint={t.kpiPortalHint}
            icon={Globe}
            value={portalNivelLabel(widgets.portal_transparencia_nivel)}
          />
        </KpiGrid>
      )}
    </section>
  );
}
