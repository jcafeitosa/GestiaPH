import { type FormEvent, type ReactNode, useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, errorMessage } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { EChart } from "@/components/app/charts/EChart.tsx";
import {
  barOptions,
  type ChartOption,
  donutOptions,
  formatDayKey,
  formatValue,
  lineAreaOptions,
} from "@/components/app/charts/presets.ts";
import type { ChartTheme } from "@/components/app/charts/theme.ts";
import { type DataColumn, DataTable } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { ChartCard } from "@/components/app/dashboard/ChartCard.tsx";
import { bogotaDayKey, bogotaWeekKey, countBy } from "@/components/app/dashboard/aggregate.ts";
import { ChartAreaInteractive, type DailyPoint } from "@/components/app/dashboard/shadcn/ChartAreaInteractive.tsx";
import { SectionCard as StatCard } from "@/components/app/dashboard/shadcn/SectionCards.tsx";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import type { Role } from "@/features/types.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { esCO } from "@/locales/es-CO.ts";
import { administracionEs } from "@/locales/es-CO/administracion.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { buttonVariants } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import {
  type Pqrs,
  type PqrsStatus,
  type SacTicket,
  useCreatePqrs,
  usePqrsList,
  useSacTickets,
} from "../api.ts";
import { administracionSections } from "../sections.ts";

// Mirror the roles enforced by apps/api/src/modules/operations/handlers.ts.
const PQRS_READ_ROLES: readonly Role[] = ["admin_ph", "staff", "presidente_consejo", "consejero"];
const SAC_READ_ROLES: readonly Role[] = ["admin_ph", "director", "staff"];
const PQRS_CREATE_ROLES: readonly Role[] = ["admin_ph", "residente", "copropietario"];

const PQRS_STATUSES: readonly PqrsStatus[] = ["open", "in_progress", "closed"];
const SAC_STATUSES: readonly SacTicket["status"][] = [
  "nuevo",
  "en_proceso",
  "pendiente_cliente",
  "escalado",
  "resuelto",
  "cerrado",
];
const DEFAULT_PQRS_TYPE = "PQRS-PET";
const MIN_SUBJECT_LENGTH = 3;

const page = administracionEs.page;
const kpi = administracionEs.kpi;
const pqrs = administracionEs.pqrs;
const sac = administracionEs.sac;
const pqrsTypes = administracionEs.pqrsTypes as Record<string, string>;

function hasAnyRole(roles: readonly Role[] | undefined, allowed: readonly Role[]): boolean {
  return roles?.some((role) => allowed.includes(role)) ?? false;
}

function failureKind(error: unknown): "forbidden" | "notAvailable" | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "forbidden";
  if (error.status === 501) return "notAvailable";
  return undefined;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(iso));
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

const dash = administracionEs.dashboard;
const NO_PQRS: readonly Pqrs[] = [];
const NO_SAC: readonly SacTicket[] = [];
const WEEK_COUNT = 8;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const CSV_FILE_NAME = "pqrs.csv";
const PQRS_STAT_LABELS: Record<PqrsStatus, string> = {
  open: kpi.pqrsOpen,
  in_progress: kpi.pqrsInProgress,
  closed: kpi.pqrsClosed,
};

function statValue(count: number | undefined): string {
  return count === undefined ? "—" : formatValue(count);
}

function chartStatus(
  query: { isPending: boolean; isError: boolean },
  hasData: boolean,
): "loading" | "error" | "empty" | "ready" {
  if (query.isPending) return "loading";
  if (query.isError) return "error";
  return hasData ? "ready" : "empty";
}

function lastWeekKeys(now: number): string[] {
  return Array.from({ length: WEEK_COUNT }, (_, index) =>
    bogotaWeekKey(now - (WEEK_COUNT - 1 - index) * WEEK_MS),
  );
}

function buildPqrsCharts(items: readonly Pqrs[], now: number) {
  const weekCounts = countBy(items, (item) => bogotaWeekKey(item.created_at));
  const weekKeys = lastWeekKeys(now);
  const typeCounts = countBy(items, (item) => item.type_code);
  const statusCounts = countBy(items, (item) => item.status);
  const typeCodes = [...new Set([...Object.keys(pqrsTypes), ...typeCounts.keys()])];

  return {
    weekly: {
      labels: weekKeys.map((key) => formatDayKey(key)),
      values: weekKeys.map((key) => weekCounts.get(key) ?? 0),
    },
    byType: typeCodes
      .map((code) => ({ label: pqrsTypes[code] ?? code, value: typeCounts.get(code) ?? 0 }))
      .sort((a, b) => a.value - b.value),
    byStatus: PQRS_STATUSES.map((status) => ({
      name: esCO.labels.pqrsStatus[status],
      value: statusCounts.get(status) ?? 0,
    })),
  };
}

const DAY_COUNT = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One point per Bogotá day over the last 90 days, so every range is a slice of the same series. */
function buildDailyPoints(items: readonly Pqrs[], now: number): DailyPoint[] {
  const counts = countBy(items, (item) => bogotaDayKey(item.created_at));
  return Array.from({ length: DAY_COUNT }, (_, index) => {
    const date = bogotaDayKey(now - (DAY_COUNT - 1 - index) * DAY_MS);
    return { date, value: counts.get(date) ?? 0 };
  });
}

// Horizontal bars put the first category at the bottom, so the list is sorted ascending.
function barWithTopHighlight(
  theme: ChartTheme,
  { labels, values, name }: { labels: string[]; values: number[]; name: string },
): ChartOption {
  const top = values.indexOf(Math.max(...values));
  return {
    ...barOptions(theme, { categories: labels, values, name, horizontal: true, integer: true }),
    series: [
      {
        type: "bar",
        name,
        barMaxWidth: 28,
        data: values.map((value, index) => ({
          value,
          itemStyle: { color: index === top ? theme.success : theme.primary },
        })),
        itemStyle: { borderRadius: [0, 4, 4, 0] },
      },
    ],
  };
}

function PqrsSectionCards() {
  const query = usePqrsList();
  const items = query.data?.items;
  const count = (status: PqrsStatus) => items?.filter((item) => item.status === status).length;

  return (
    <>
      {PQRS_STATUSES.map((status) => (
        <StatCard
          key={status}
          label={PQRS_STAT_LABELS[status]}
          value={statValue(count(status))}
          loading={query.isPending}
        />
      ))}
    </>
  );
}

function SacSectionCard() {
  const query = useSacTickets();
  const escalated = query.data?.items.filter((item) => item.status === "escalado").length;

  return (
    <StatCard label={kpi.sacEscalated} value={statValue(escalated)} loading={query.isPending} />
  );
}

function PqrsCharts() {
  const query = usePqrsList();
  const items = query.data?.items ?? NO_PQRS;
  const charts = useMemo(() => buildPqrsCharts(items, Date.now()), [items]);
  const dailyPoints = useMemo(() => buildDailyPoints(items, Date.now()), [items]);
  const status = chartStatus(query, items.length > 0);
  const onRetry = () => void query.refetch();

  const weeklyOption = useCallback(
    (theme: ChartTheme): ChartOption =>
      lineAreaOptions(theme, {
        categories: charts.weekly.labels,
        series: [{ name: dash.charts.weekly.series, values: charts.weekly.values }],
        area: true,
        integer: true,
      }),
    [charts],
  );
  const byTypeOption = useCallback(
    (theme: ChartTheme): ChartOption =>
      barWithTopHighlight(theme, {
        labels: charts.byType.map((row) => row.label),
        values: charts.byType.map((row) => row.value),
        name: dash.charts.byType.series,
      }),
    [charts],
  );
  const byStatusOption = useCallback(
    (theme: ChartTheme): ChartOption => donutOptions(theme, { data: charts.byStatus }),
    [charts],
  );

  return (
    <DashboardGrid>
      <DashboardItem span={8}>
        {status === "ready" ? (
          <ChartAreaInteractive
            title={dash.charts.trend.title}
            description={dash.charts.trend.description}
            points={dailyPoints}
            labels={dash.charts.trend}
            countSeries
          />
        ) : (
        <ChartCard
          title={dash.charts.weekly.title}
          description={dash.charts.weekly.description}
          status={status}
          emptyMessage={dash.charts.empty}
          errorMessage={dash.charts.error}
          onRetry={onRetry}
          headingLevel={3}
        >
          <EChart
            option={weeklyOption}
            aria-label={dash.charts.weekly.ariaLabel}
            table={{
              caption: dash.charts.weekly.title,
              headers: dash.charts.weekly.tableHeaders,
              rows: charts.weekly.labels.map((label, index) => [
                label,
                charts.weekly.values[index] ?? 0,
              ]),
            }}
          />
        </ChartCard>
        )}
      </DashboardItem>
      <DashboardItem span={4}>
        <ChartCard
          title={dash.charts.byStatus.title}
          description={dash.charts.byStatus.description}
          status={status}
          emptyMessage={dash.charts.empty}
          errorMessage={dash.charts.error}
          onRetry={onRetry}
          headingLevel={3}
        >
          <EChart
            option={byStatusOption}
            aria-label={dash.charts.byStatus.ariaLabel}
            table={{
              caption: dash.charts.byStatus.title,
              headers: dash.charts.byStatus.tableHeaders,
              rows: charts.byStatus.map((row) => [row.name, row.value]),
            }}
          />
        </ChartCard>
      </DashboardItem>
      <DashboardItem span={12}>
        <ChartCard
          title={dash.charts.byType.title}
          description={dash.charts.byType.description}
          status={status}
          emptyMessage={dash.charts.empty}
          errorMessage={dash.charts.error}
          onRetry={onRetry}
          headingLevel={3}
        >
          <EChart
            option={byTypeOption}
            aria-label={dash.charts.byType.ariaLabel}
            table={{
              caption: dash.charts.byType.title,
              headers: dash.charts.byType.tableHeaders,
              rows: charts.byType.map((row) => [row.label, row.value]),
            }}
          />
        </ChartCard>
      </DashboardItem>
    </DashboardGrid>
  );
}

function SacStatusChart() {
  const query = useSacTickets();
  const items = query.data?.items ?? NO_SAC;
  const rows = useMemo(() => {
    const counts = countBy(items, (item) => item.status);
    return SAC_STATUSES.map((status) => ({
      name: esCO.labels.sacStatus[status],
      value: counts.get(status) ?? 0,
    }));
  }, [items]);
  const option = useCallback(
    (theme: ChartTheme): ChartOption => donutOptions(theme, { data: rows }),
    [rows],
  );

  return (
    <ChartCard
      title={dash.charts.sacByStatus.title}
      description={dash.charts.sacByStatus.description}
      status={chartStatus(query, items.length > 0)}
      emptyMessage={dash.charts.empty}
      errorMessage={dash.charts.error}
      onRetry={() => void query.refetch()}
      headingLevel={3}
    >
      <EChart
        option={option}
        aria-label={dash.charts.sacByStatus.ariaLabel}
        table={{
          caption: dash.charts.sacByStatus.title,
          headers: dash.charts.sacByStatus.tableHeaders,
          rows: rows.map((row) => [row.name, row.value]),
        }}
      />
    </ChartCard>
  );
}

function csvField(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function downloadPqrsCsv(items: readonly Pqrs[]): void {
  const header = [
    pqrs.columns.radicado,
    pqrs.columns.subject,
    pqrs.columns.type,
    pqrs.columns.status,
    pqrs.columns.routedTo,
    pqrs.columns.createdAt,
  ];
  const lines = items.map((row) => [
    row.radicado_number,
    row.subject,
    pqrsTypes[row.type_code] ?? row.type_code,
    esCO.labels.pqrsStatus[row.status],
    row.routed_to,
    formatDate(row.created_at),
  ]);
  const csv = `\uFEFF${[header, ...lines].map((line) => line.map(csvField).join(",")).join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = CSV_FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}

function ExportPqrsButton() {
  const query = usePqrsList();
  const items = query.data?.items;

  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 sm:min-h-9")}
      disabled={items === undefined}
      onClick={() => {
        if (items) downloadPqrsCsv(items);
      }}
    >
      {dash.actions.exportCsv}
    </button>
  );
}

const pqrsColumns: DataColumn<Pqrs>[] = [
  {
    id: "radicado",
    header: pqrs.columns.radicado,
    cell: (row) => <span className="tabular-nums">{row.radicado_number}</span>,
  },
  { id: "subject", header: pqrs.columns.subject, cell: (row) => row.subject },
  {
    id: "type",
    header: pqrs.columns.type,
    cell: (row) => pqrsTypes[row.type_code] ?? row.type_code,
  },
  {
    id: "status",
    header: pqrs.columns.status,
    cell: (row) => (
      <StatusBadge tone={statusTone(row.status)}>{esCO.labels.pqrsStatus[row.status]}</StatusBadge>
    ),
  },
  { id: "routedTo", header: pqrs.columns.routedTo, cell: (row) => row.routed_to },
  {
    id: "createdAt",
    header: pqrs.columns.createdAt,
    cell: (row) => formatDate(row.created_at),
  },
  {
    id: "action",
    header: pqrs.columns.action,
    cell: (row) => (
      <Link
        to={`/admin/pqrs/${encodeURIComponent(row.id)}`}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11 sm:min-h-9")}
      >
        {pqrs.open}
      </Link>
    ),
  },
];

const sacColumns: DataColumn<SacTicket>[] = [
  { id: "subject", header: sac.columns.subject, cell: (row) => row.subject },
  { id: "tier", header: sac.columns.tier, cell: () => sac.tier },
  {
    id: "status",
    header: sac.columns.status,
    cell: (row) => (
      <StatusBadge tone={statusTone(row.status)}>{esCO.labels.sacStatus[row.status]}</StatusBadge>
    ),
  },
];

function PqrsSection() {
  const query = usePqrsList();
  const failure = failureKind(query.error);

  if (failure === "forbidden") {
    return (
      <SectionCard title={pqrs.title} description={pqrs.description}>
        <StateMessage variant="error" message={pqrs.forbidden} />
      </SectionCard>
    );
  }
  if (failure === "notAvailable") {
    return (
      <SectionCard title={pqrs.title} description={pqrs.description}>
        <Alert role="status">
          <AlertDescription>{pqrs.notAvailable}</AlertDescription>
        </Alert>
      </SectionCard>
    );
  }

  return (
    <DataTable
      title={pqrs.title}
      description={pqrs.description}
      caption={pqrs.caption}
      actions={<ExportPqrsButton />}
      columns={pqrsColumns}
      rows={query.data?.items}
      getRowId={(row) => row.id}
      getSearchText={(row) => `${row.radicado_number} ${row.subject}`}
      filter={{
        label: pqrs.filterLabel,
        options: PQRS_STATUSES.map((value) => ({ value, label: esCO.labels.pqrsStatus[value] })),
        getValue: (row) => row.status,
      }}
      isLoading={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      emptyMessage={pqrs.emptyMessage}
    />
  );
}

function SacSection() {
  const query = useSacTickets();
  const failure = failureKind(query.error);

  if (failure === "forbidden") {
    return (
      <SectionCard title={sac.title} description={sac.description}>
        <StateMessage variant="error" message={sac.forbidden} />
      </SectionCard>
    );
  }
  if (failure === "notAvailable") {
    return (
      <SectionCard title={sac.title} description={sac.description}>
        <Alert role="status">
          <AlertDescription>{sac.notAvailable}</AlertDescription>
        </Alert>
      </SectionCard>
    );
  }

  return (
    <DataTable
      title={sac.title}
      description={sac.description}
      caption={sac.caption}
      columns={sacColumns}
      rows={query.data?.items}
      getRowId={(row) => row.id}
      getSearchText={(row) => row.subject}
      filter={{
        label: sac.filterLabel,
        options: SAC_STATUSES.map((value) => ({ value, label: esCO.labels.sacStatus[value] })),
        getValue: (row) => row.status,
      }}
      isLoading={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      emptyMessage={sac.emptyMessage}
    />
  );
}

function CreatePqrsCard() {
  const form = pqrs.form;
  const create = useCreatePqrs();
  const [subject, setSubject] = useState("");
  const [typeCode, setTypeCode] = useState(DEFAULT_PQRS_TYPE);
  const [subjectError, setSubjectError] = useState<string>();

  const createError = create.error
    ? create.error instanceof ApiError && create.error.status === 403
      ? pqrs.forbidden
      : errorMessage(create.error)
    : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = subject.trim();
    if (trimmed.length < MIN_SUBJECT_LENGTH) {
      setSubjectError(form.subjectTooShort);
      return;
    }
    setSubjectError(undefined);
    create.mutate({ subject: trimmed, type_code: typeCode }, { onSuccess: () => setSubject("") });
  }

  return (
    <SectionCard title={form.title} description={form.description}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField id="pqrs-subject" label={form.subject} hint={form.subjectHint} error={subjectError}>
          {(control) => (
            <Input
              {...control}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          )}
        </FormField>

        <FormField id="pqrs-type" label={form.type}>
          {(control) => (
            <Select value={typeCode} onValueChange={setTypeCode}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(pqrsTypes).map(([code, label]) => (
                  <SelectItem key={code} value={code}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        {createError && <StateMessage variant="error" message={createError} error={create.error} />}
        {create.data && (
          <p className="text-sm text-status-success">
            {form.created(create.data.pqrs.radicado_number)}
          </p>
        )}

        <SubmitButton
          pending={create.isPending}
          done={create.isSuccess}
          pendingLabel={form.pending}
          doneLabel={create.data ? form.created(create.data.pqrs.radicado_number) : form.done}
          className="min-h-11 sm:min-h-9 w-full sm:w-auto"
        >
          {form.submit}
        </SubmitButton>
      </form>
    </SectionCard>
  );
}

export default function AdminPage() {
  const membership = useActiveMembership();
  const roles = membership.active?.roles;
  const canReadPqrs = hasAnyRole(roles, PQRS_READ_ROLES);
  const canReadSac = hasAnyRole(roles, SAC_READ_ROLES);
  const canCreatePqrs = hasAnyRole(roles, PQRS_CREATE_ROLES);
  const hasContent = canReadPqrs || canReadSac || canCreatePqrs;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={page.title} description={page.description} />
      <SectionTabs label={administracionEs.sections.label} items={[...administracionSections]} />

      {membership.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : !hasContent ? (
        <StateMessage variant="empty" message={administracionEs.common.noPermission} />
      ) : (
        <>
          {(canReadPqrs || canReadSac) && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {canReadPqrs && <PqrsSectionCards />}
              {canReadSac && <SacSectionCard />}
            </div>
          )}
          {canReadPqrs && <PqrsCharts />}
          {canReadSac && <SacStatusChart />}

          <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
            {canCreatePqrs && (
              <div className="lg:col-span-1">
                <CreatePqrsCard />
              </div>
            )}
            <div
              className={cn(
                "flex min-w-0 flex-col gap-6",
                canCreatePqrs ? "lg:col-span-2" : "lg:col-span-3",
              )}
            >
              {canReadPqrs && <PqrsSection />}
              {canReadSac && <SacSection />}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
