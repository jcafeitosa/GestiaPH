import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { createSecurityIncident, fetchParcels, fetchSecurityIncidents, fetchVisitors, type ParcelPending, type VisitorLog } from "@/api/operations.ts";
import { ApiError } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { EChart } from "@/components/app/charts/EChart";
import { barOptions, donutOptions, formatValue } from "@/components/app/charts/presets";
import { ChartCard, type ChartCardStatus } from "@/components/app/dashboard/ChartCard";
import { SectionCard } from "@/components/app/dashboard/shadcn/SectionCards";
import { countBy, topN } from "@/components/app/dashboard/aggregate";
import { DataTable, type DataColumn } from "@/components/app/DataTable";
import { FormField } from "@/components/app/FormField";
import { PageHeader } from "@/components/app/PageHeader";
import GuestWifiHeader from "../components/GuestWifiHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { formatDateTime } from "@/lib/format.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { esCO } from "@/locales/es-CO.ts";
import { porteriaEs } from "@/locales/es-CO/porteria.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";
import { Textarea } from "@/ui/textarea";
import { incidentKinds, incidentSeverities, porteriaKeys, type IncidentKind, type IncidentSeverity, type SecurityIncident } from "../api.ts";

const CLOSED_STATUSES: Record<SecurityIncident["status"], boolean> = {
  radicado: false,
  en_investigacion: false,
  en_tramite: false,
  cerrado: true,
  archivado: true,
};
const SUMMARY_MIN = 5;

type Tab = "turno" | "novedades" | "paquetes";
type ChartTheme = Parameters<typeof barOptions>[0];

const TAB_LABELS: Record<Tab, string> = {
  turno: porteriaEs.tabShift,
  novedades: porteriaEs.tabIncidents,
  paquetes: porteriaEs.tabParcels,
};
const HOUR_LABELS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));
// Bogotá is UTC-5 all year: its hour is (UTC hour + 19) % 24.
const BOGOTA_HOUR_SHIFT = 19;
const WEEK_MS = 7 * 86_400_000;

const visitorColumns: DataColumn<VisitorLog>[] = [
  { id: "visitor", header: esCO.porteria.colVisitor, cell: (row) => row.visitor_name },
  { id: "entry", header: esCO.porteria.colEntry, cell: (row) => formatDateTime(row.checked_in_at) },
];

const parcelColumns: DataColumn<ParcelPending>[] = [
  { id: "unit", header: esCO.porteria.unit, cell: (row) => row.recipient_unit },
];

function chartStatus(query: { isPending: boolean; isError: boolean }, count: number): ChartCardStatus {
  if (query.isPending) return "loading";
  if (query.isError) return "error";
  return count === 0 ? "empty" : "ready";
}

export default function PorteriaPage() {
  const membership = useActiveMembership();
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const roles = membership.active?.roles ?? [];
  const canSeeGate = roles.includes("porteria") || roles.includes("admin_ph");
  const canRegister = canSeeGate || roles.includes("staff");
  const canReadIncidents = canRegister || roles.includes("presidente_consejo") || roles.includes("consejero");

  const availableTabs = [
    canSeeGate && "turno",
    canReadIncidents && "novedades",
    canSeeGate && "paquetes",
  ].filter((tab): tab is Tab => tab !== false);
  const [tab, setTab] = useState<Tab>(availableTabs[0] ?? "turno");

  const visitors = useQuery({
    queryKey: porteriaKeys.visitors(copropertyId),
    queryFn: async () => (await fetchVisitors()).items,
    enabled: canSeeGate && copropertyId !== null,
  });
  const parcels = useQuery({
    queryKey: porteriaKeys.parcels(copropertyId),
    queryFn: async () => (await fetchParcels()).items,
    enabled: canSeeGate && copropertyId !== null,
  });
  const incidents = useQuery({
    queryKey: porteriaKeys.incidents(copropertyId),
    queryFn: async () => (await fetchSecurityIncidents()).items,
    enabled: canReadIncidents && copropertyId !== null,
  });

  const visitorRows = useMemo(() => visitors.data ?? [], [visitors.data]);
  const parcelRows = useMemo(() => parcels.data ?? [], [parcels.data]);
  const incidentRows = useMemo(() => incidents.data ?? [], [incidents.data]);

  const hourCounts = useMemo(() => {
    const counts = Array.from({ length: 24 }, () => 0);
    for (const visitor of visitorRows) {
      counts[(new Date(visitor.checked_in_at).getUTCHours() + BOGOTA_HOUR_SHIFT) % 24] += 1;
    }
    return counts;
  }, [visitorRows]);
  const peakHour = hourCounts.indexOf(Math.max(...hourCounts));

  const weekly = useMemo(() => {
    const now = Date.now();
    let current = 0;
    let previous = 0;
    for (const visitor of visitorRows) {
      const age = now - new Date(visitor.checked_in_at).getTime();
      if (age <= WEEK_MS) current += 1;
      else if (age <= 2 * WEEK_MS) previous += 1;
    }
    return { current, previous };
  }, [visitorRows]);

  const openIncidents = incidentRows.filter((incident) => !CLOSED_STATUSES[incident.status]);
  const criticalOpen = openIncidents.filter((incident) => incident.severity === "critical").length;
  const severityCounts = useMemo(() => countBy(incidentRows, (incident) => incident.severity), [incidentRows]);
  const kindCounts = useMemo(() => countBy(incidentRows, (incident) => incident.kind), [incidentRows]);

  const parcelsByUnit = useMemo(
    () =>
      topN(
        [...countBy(parcelRows, (parcel) => parcel.recipient_unit)].map(([unit, count]) => ({ unit, count })),
        10,
        (row) => row.count,
      ),
    [parcelRows],
  );

  const hourlyOption = useCallback(
    (theme: ChartTheme) =>
      barOptions(theme, { categories: HOUR_LABELS, values: hourCounts, name: porteriaEs.chartVisitorsName }),
    [hourCounts],
  );
  const severityOption = useCallback(
    (theme: ChartTheme) =>
      barOptions(theme, {
        categories: incidentSeverities.map((severity) => esCO.labels.incidentSeverity[severity]),
        values: incidentSeverities.map((severity) => severityCounts.get(severity) ?? 0),
        name: porteriaEs.chartIncidentsName,
      }),
    [severityCounts],
  );
  const kindOption = useCallback(
    (theme: ChartTheme) =>
      donutOptions(theme, {
        data: incidentKinds.map((kind) => ({
          name: esCO.labels.incidentKind[kind],
          value: kindCounts.get(kind) ?? 0,
        })),
      }),
    [kindCounts],
  );
  const parcelsOption = useCallback(
    (theme: ChartTheme) =>
      barOptions(theme, {
        categories: parcelsByUnit.map((row) => row.unit),
        values: parcelsByUnit.map((row) => row.count),
        name: porteriaEs.chartParcelsName,
        horizontal: true,
      }),
    [parcelsByUnit],
  );

  if (availableTabs.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={esCO.porteria.title} description={porteriaEs.description} />
        <Alert>
          <AlertDescription>{porteriaEs.noAccess}</AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={esCO.porteria.title}
        description={porteriaEs.description}
        actions={canSeeGate ? <GuestWifiHeader copropertyId={copropertyId} /> : undefined}
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)} className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start sm:w-auto">
          {availableTabs.map((item) => (
            <TabsTrigger key={item} value={item} className="min-h-11 sm:min-h-9">
              {TAB_LABELS[item]}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="turno" className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <SectionCard
              label={porteriaEs.kpiVisitors}
              value={formatValue(visitorRows.length)}
              comparison={weekly}
              comparisonLabel={porteriaEs.comparisonWeek}
              loading={visitors.isPending}
            />
            <SectionCard
              label={porteriaEs.kpiPeakHour}
              value={visitorRows.length === 0 ? "—" : `${HOUR_LABELS[peakHour]}:00`}
              hint={visitorRows.length === 0 ? porteriaEs.peakEmpty : porteriaEs.peakHint}
              loading={visitors.isPending}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-1">
              <ChartCard
                title={porteriaEs.chartHourly}
                description={porteriaEs.chartHourlyDescription}
                status={chartStatus(visitors, visitorRows.length)}
                emptyMessage={porteriaEs.chartEmpty}
                onRetry={() => void visitors.refetch()}
              >
                <EChart
                  option={hourlyOption}
                  aria-label={porteriaEs.chartHourlyAria}
                  table={{
                    caption: porteriaEs.chartHourly,
                    headers: [porteriaEs.chartHourlyTableHour, porteriaEs.chartHourlyTableCount],
                    rows: HOUR_LABELS.map((hour, index) => [`${hour}:00`, hourCounts[index] ?? 0]),
                  }}
                />
              </ChartCard>
            </div>
            <div className="min-w-0 lg:col-span-2">
              <Guarded id="porteria-visitors-title" title={esCO.porteria.visitors} error={visitors.error}>
                <DataTable<VisitorLog>
                  title={esCO.porteria.visitors}
                  caption={esCO.porteria.visitorsCaption}
                  columns={visitorColumns}
                  rows={visitorRows}
                  getRowId={(row) => row.id}
                  getSearchText={(row) => row.visitor_name}
                  isLoading={visitors.isPending}
                  isError={visitors.isError}
                  onRetry={() => void visitors.refetch()}
                  emptyMessage={esCO.porteria.visitorsEmpty}
                />
              </Guarded>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="novedades" className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <SectionCard
              label={porteriaEs.kpiOpenIncidents}
              value={formatValue(openIncidents.length)}
              loading={incidents.isPending}
            />
            <SectionCard
              label={porteriaEs.kpiCriticalIncidents}
              value={formatValue(criticalOpen)}
              hint={porteriaEs.kpiCriticalHint}
              loading={incidents.isPending}
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            {canRegister ? (
              <div className="min-w-0 lg:col-span-1">
                <IncidentForm
                  onRegistered={() => void queryClient.invalidateQueries({ queryKey: porteriaKeys.incidents(copropertyId) })}
                />
              </div>
            ) : null}
            <div className={canRegister ? "min-w-0 lg:col-span-2" : "min-w-0 lg:col-span-3"}>
              <Guarded id="porteria-incidents-title" title={esCO.porteria.security} error={incidents.error}>
                <div className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <ChartCard
                      title={porteriaEs.chartSeverity}
                      status={chartStatus(incidents, incidentRows.length)}
                      emptyMessage={porteriaEs.chartEmpty}
                      onRetry={() => void incidents.refetch()}
                    >
                      <EChart
                        option={severityOption}
                        aria-label={porteriaEs.chartSeverityAria}
                        table={{
                          caption: porteriaEs.chartSeverity,
                          headers: [porteriaEs.chartTableCategory, porteriaEs.chartTableCount],
                          rows: incidentSeverities.map((severity) => [
                            esCO.labels.incidentSeverity[severity],
                            severityCounts.get(severity) ?? 0,
                          ]),
                        }}
                      />
                    </ChartCard>
                    <ChartCard
                      title={porteriaEs.chartKind}
                      status={chartStatus(incidents, incidentRows.length)}
                      emptyMessage={porteriaEs.chartEmpty}
                      onRetry={() => void incidents.refetch()}
                    >
                      <EChart
                        option={kindOption}
                        aria-label={porteriaEs.chartKindAria}
                        table={{
                          caption: porteriaEs.chartKind,
                          headers: [porteriaEs.chartTableCategory, porteriaEs.chartTableCount],
                          rows: incidentKinds.map((kind) => [esCO.labels.incidentKind[kind], kindCounts.get(kind) ?? 0]),
                        }}
                      />
                    </ChartCard>
                  </div>
                  <DataTable<SecurityIncident>
                    title={esCO.porteria.security}
                    caption={esCO.porteria.incidentsCaption}
                    columns={incidentColumns}
                    rows={incidentRows}
                    getRowId={(row) => row.id}
                    getSearchText={(row) => row.summary}
                    filter={severityFilter}
                    isLoading={incidents.isPending}
                    isError={incidents.isError}
                    onRetry={() => void incidents.refetch()}
                    emptyMessage={esCO.porteria.incidentsEmpty}
                  />
                </div>
              </Guarded>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="paquetes" className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <SectionCard label={porteriaEs.kpiParcels} value={formatValue(parcelRows.length)} loading={parcels.isPending} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="min-w-0 lg:col-span-1">
              <ChartCard
                title={porteriaEs.chartParcels}
                status={chartStatus(parcels, parcelRows.length)}
                emptyMessage={porteriaEs.chartEmpty}
                onRetry={() => void parcels.refetch()}
              >
                <EChart
                  option={parcelsOption}
                  aria-label={porteriaEs.chartParcelsAria}
                  table={{
                    caption: porteriaEs.chartParcels,
                    headers: [porteriaEs.chartParcelsTableUnit, porteriaEs.chartParcelsTableCount],
                    rows: parcelsByUnit.map((row) => [row.unit, row.count]),
                  }}
                />
              </ChartCard>
            </div>
            <div className="min-w-0 lg:col-span-2">
              <Guarded id="porteria-parcels-title" title={esCO.porteria.parcels} error={parcels.error}>
                <DataTable<ParcelPending>
                  title={esCO.porteria.parcels}
                  caption={esCO.porteria.parcelsCaption}
                  columns={parcelColumns}
                  rows={parcelRows}
                  getRowId={(row) => row.id}
                  getSearchText={(row) => row.recipient_unit}
                  isLoading={parcels.isPending}
                  isError={parcels.isError}
                  onRetry={() => void parcels.refetch()}
                  emptyMessage={esCO.porteria.parcelsEmpty}
                />
              </Guarded>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

const incidentColumns: DataColumn<SecurityIncident>[] = [
  {
    id: "kind",
    header: esCO.porteria.colNovelty,
    cell: (row) => (
      <div className="space-y-0.5">
        <p className="font-medium">{esCO.labels.incidentKind[row.kind]}</p>
        <p className="line-clamp-2 text-muted-foreground">{row.summary}</p>
      </div>
    ),
  },
  {
    id: "severity",
    header: esCO.porteria.colSeverity,
    cell: (row) => (
      <StatusBadge tone={statusTone(row.severity)}>{esCO.labels.incidentSeverity[row.severity]}</StatusBadge>
    ),
  },
  {
    id: "status",
    header: esCO.porteria.colStatus,
    cell: (row) => <StatusBadge tone={statusTone(row.status)}>{esCO.labels.incidentStatus[row.status]}</StatusBadge>,
  },
  {
    id: "created",
    header: porteriaEs.colCreated,
    cell: (row) => formatDateTime(row.created_at),
    className: "whitespace-nowrap",
  },
];

const severityFilter = {
  label: porteriaEs.severityFilter,
  options: incidentSeverities.map((value) => ({ value, label: esCO.labels.incidentSeverity[value] })),
  getValue: (row: SecurityIncident) => row.severity,
};

function IncidentForm({ onRegistered }: { onRegistered: () => void }) {
  const [kind, setKind] = useState<IncidentKind>("novedad");
  const [severity, setSeverity] = useState<IncidentSeverity>("low");
  const [summary, setSummary] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const summaryId = useId();

  const mutation = useMutation({
    mutationFn: () => createSecurityIncident({ kind, severity, summary: summary.trim() }),
    onSuccess: () => {
      setSummary("");
      setSubmitted(false);
      onRegistered();
    },
  });

  const summaryError = submitted && summary.trim().length < SUMMARY_MIN ? porteriaEs.summaryTooShort : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (summary.trim().length < SUMMARY_MIN) return;
    mutation.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{porteriaEs.formTitle}</CardTitle>
        <CardDescription>{porteriaEs.formDescription}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <FormField id={`${summaryId}-kind`} label={esCO.porteria.kind}>
              {(control) => (
                <Select value={kind} onValueChange={(value) => setKind(value as IncidentKind)}>
                  <SelectTrigger
                    id={control.id}
                    aria-describedby={control["aria-describedby"]}
                    aria-invalid={control["aria-invalid"]}
                    className="h-11 w-full sm:h-9"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {incidentKinds.map((value) => (
                      <SelectItem key={value} value={value}>
                        {esCO.labels.incidentKind[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField id={`${summaryId}-severity`} label={esCO.porteria.severity}>
              {(control) => (
                <Select value={severity} onValueChange={(value) => setSeverity(value as IncidentSeverity)}>
                  <SelectTrigger
                    id={control.id}
                    aria-describedby={control["aria-describedby"]}
                    aria-invalid={control["aria-invalid"]}
                    className="h-11 w-full sm:h-9"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {incidentSeverities.map((value) => (
                      <SelectItem key={value} value={value}>
                        {esCO.labels.incidentSeverity[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          </div>

          <FormField
            id={summaryId}
            label={esCO.porteria.newIncident}
            hint={esCO.porteria.incidentHint}
            error={summaryError}
          >
            {(control) => (
              <Textarea
                {...control}
                rows={4}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                className="min-h-11 sm:min-h-9"
              />
            )}
          </FormField>
          {mutation.isError && <StateMessage variant="error" error={mutation.error} />}

          <SubmitButton
            pending={mutation.isPending}
            done={mutation.isSuccess && !mutation.isPending}
            pendingLabel={porteriaEs.submitPending}
            doneLabel={porteriaEs.submitDone}
            className="w-full"
          >
            {esCO.porteria.saveIncident}
          </SubmitButton>
        </form>
      </CardContent>
    </Card>
  );
}

/**
 * Keeps the block visible when the API denies access (403) or is not
 * available yet (501), so the user sees why the data is missing.
 */
function Guarded({
  id,
  title,
  error,
  children,
}: {
  id: string;
  title: string;
  error: unknown;
  children: ReactNode;
}) {
  if (error instanceof ApiError && error.status === 403) {
    return (
      <Card>
        <CardHeader>
          <CardTitle id={id}>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <StateMessage variant="error" error={error} />
        </CardContent>
      </Card>
    );
  }
  if (error instanceof ApiError && error.status === 501) {
    return (
      <Card>
        <CardHeader>
          <CardTitle id={id}>{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertDescription>{esCO.errors.status[501]}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }
  return children;
}
