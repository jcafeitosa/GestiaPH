import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError, errorMessage, shouldRetryQuery } from "@/api/client.ts";
import { fetchMonthClose } from "@/api/finance.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid.tsx";
import { StatCard } from "@/components/app/dashboard/StatCard.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { currentPeriodInBogota, PERIOD_REGEX } from "@/lib/format.ts";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { esCO } from "@/locales/es-CO.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Input } from "@/ui/input.tsx";
import { consejoSections } from "../sections.ts";

const t = consejoEs.cierre;

function yesNo(value: boolean): string {
  return value ? consejoEs.si : consejoEs.no;
}

export default function ConsejoFinanzasPage() {
  const copropertyId = useActiveCopropertyId();
  const [draft, setDraft] = useState(() => currentPeriodInBogota());
  const [period, setPeriod] = useState<string | null>(null);
  const periodValid = PERIOD_REGEX.test(draft);

  const monthClose = useQuery({
    queryKey: ["finance", copropertyId, "month-close", period],
    queryFn: () => fetchMonthClose(period as string),
    enabled: period !== null && copropertyId !== null,
    retry: shouldRetryQuery,
  });

  const unavailable = monthClose.isError && monthClose.error instanceof ApiError && monthClose.error.status === 501;
  const forbidden = monthClose.isError && monthClose.error instanceof ApiError && monthClose.error.status === 403;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (periodValid) setPeriod(draft);
  }

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <SectionTabs label={consejoEs.sectionsLabel} items={consejoSections} />

      <form onSubmit={onSubmit} className="flex flex-col items-start gap-3 sm:flex-row sm:items-end">
        <div className="w-full sm:w-64">
          <FormField
            id="fin-period"
            label={t.period}
            hint={t.periodHint}
            error={draft !== "" && !periodValid ? t.periodError : undefined}
          >
            {(control) => (
              <Input {...control} value={draft} onChange={(event) => setDraft(event.target.value)} />
            )}
          </FormField>
        </div>
        <Button type="submit" disabled={!periodValid} className="min-h-11 sm:min-h-9">
          {t.load}
        </Button>
      </form>

      {period !== null && monthClose.isPending && (
        <p role="status" className="text-sm text-muted-foreground">
          {t.loading}
        </p>
      )}

      {unavailable && (
        <Alert>
          <AlertDescription>{consejoEs.unavailable}</AlertDescription>
        </Alert>
      )}

      {monthClose.isError && !unavailable && (
        <StateMessage
          variant="error"
          message={errorMessage(monthClose.error)}
          retryLabel={forbidden ? undefined : esCO.table.retry}
          onRetry={forbidden ? undefined : () => void monthClose.refetch()}
        />
      )}

      {monthClose.data && (
        <DashboardGrid>
          <DashboardItem span={4}>
            <StatCard label={t.bank} value={yesNo(monthClose.data.bank_reconciled)} />
          </DashboardItem>
          <DashboardItem span={4}>
            <StatCard label={t.wompi} value={yesNo(monthClose.data.wompi_matched)} />
          </DashboardItem>
          <DashboardItem span={4}>
            <StatCard label={t.ledger} value={yesNo(monthClose.data.ledger_closed)} />
          </DashboardItem>
        </DashboardGrid>
      )}
    </section>
  );
}
