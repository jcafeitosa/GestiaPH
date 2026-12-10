import { useQuery } from "@tanstack/react-query";
import { errorMessage, ApiError, shouldRetryQuery } from "@/api/client.ts";
import { fetchRendicionStatus } from "../api.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { statusTone } from "@/lib/status-tones.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { esCO } from "@/locales/es-CO.ts";
import { consejoSections } from "../sections.ts";

export default function ConsejoRendicionPage() {
  const copropertyId = useActiveCopropertyId();
  const t = consejoEs.rendicion;
  const statusLabels: Record<string, string> = t.statusLabels;
  const { data, error, isError, isPending, refetch } = useQuery({
    queryKey: ["governance", copropertyId, "rendicion-status"],
    queryFn: fetchRendicionStatus,
    enabled: copropertyId !== null,
    retry: shouldRetryQuery,
  });
  const notImplemented = isError && error instanceof ApiError && error.status === 501;

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <SectionTabs label={consejoEs.sectionsLabel} items={consejoSections} />

      {isPending && !isError && <p role="status" className="text-sm text-muted-foreground">{consejoEs.resumen.loading}</p>}
      {notImplemented && (
        <Alert>
          <AlertDescription>{consejoEs.unavailable}</AlertDescription>
        </Alert>
      )}
      {isError && !notImplemented && (
        <StateMessage
          variant="error"
          message={errorMessage(error)}
          retryLabel={esCO.table.retry}
          onRetry={() => void refetch()}
        />
      )}
      {data && (
        <dl className="grid gap-4 rounded-xl border bg-card p-6 text-card-foreground sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">{t.period}</dt>
            <dd className="text-lg font-semibold">{data.open_period ?? consejoEs.sinDato}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">{t.status}</dt>
            <dd>
              {data.status ? (
                <StatusBadge tone={statusTone(data.status)}>{statusLabels[data.status] ?? t.statusUnknown}</StatusBadge>
              ) : (
                <span className="text-lg font-semibold">{consejoEs.sinDato}</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">{t.prestacion}</dt>
            <dd className="text-lg font-semibold">
              {data.prestacion_administradora_required ? consejoEs.si : consejoEs.no}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
