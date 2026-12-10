import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DoorOpen, ShieldAlert, Users } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { createSecurityIncident, fetchParcels, fetchSecurityIncidents, fetchVisitors, type ParcelPending, type VisitorLog } from "@/api/operations.ts";
import { ApiError, errorMessage } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { KpiCard, KpiGrid } from "@/components/app/Kpi.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { esCO } from "@/locales/es-CO.ts";
import { porteriaEs } from "@/locales/es-CO/porteria.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";
import {
  incidentKinds,
  incidentSeverities,
  porteriaKeys,
  type IncidentKind,
  type IncidentSeverity,
  type SecurityIncident,
} from "../api.ts";

const CLOSED_STATUSES: Record<SecurityIncident["status"], boolean> = {
  radicado: false,
  en_investigacion: false,
  en_tramite: false,
  cerrado: true,
  archivado: true,
};
const SUMMARY_MIN = 5;

export default function PorteriaPage() {
  const queryClient = useQueryClient();
  const { active } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canSeeGate = roles.includes("porteria") || roles.includes("admin_ph");
  const canRegister = canSeeGate || roles.includes("staff");
  const canReadIncidents = canRegister || roles.includes("presidente_consejo") || roles.includes("consejero");
  const visitors = useQuery({
    queryKey: porteriaKeys.visitors,
    queryFn: async () => (await fetchVisitors()).items,
    enabled: canSeeGate,
  });
  const parcels = useQuery({
    queryKey: porteriaKeys.parcels,
    queryFn: async () => (await fetchParcels()).items,
    enabled: canSeeGate,
  });
  const incidents = useQuery({
    queryKey: porteriaKeys.incidents,
    queryFn: async () => (await fetchSecurityIncidents()).items,
    enabled: canReadIncidents,
  });

  const incidentRows = incidents.data;
  const openIncidents = incidentRows?.filter((row) => !CLOSED_STATUSES[row.status]);
  const criticalOpen = openIncidents?.filter((row) => row.severity === "critical");
  return (
    <div className="space-y-6">
      <PageHeader title={esCO.porteria.title} description={porteriaEs.description} />

      <KpiGrid>
        {canSeeGate ? (
          <>
            <KpiCard
              label={porteriaEs.kpiVisitors}
              value={visitors.data ? visitors.data.length : "—"}
              icon={Users}
            />
            <KpiCard
              label={porteriaEs.kpiParcels}
              value={parcels.data ? parcels.data.length : "—"}
              icon={DoorOpen}
            />
          </>
        ) : null}
        {canReadIncidents ? (
          <>
            <KpiCard
              label={porteriaEs.kpiOpenIncidents}
              value={openIncidents ? openIncidents.length : "—"}
              icon={ShieldAlert}
            />
            <KpiCard
              label={porteriaEs.kpiCriticalIncidents}
              value={criticalOpen ? criticalOpen.length : "—"}
              hint={porteriaEs.kpiCriticalHint}
              icon={ShieldAlert}
            />
          </>
        ) : null}
      </KpiGrid>

      <div className="grid gap-6 lg:grid-cols-3">
        {canRegister ? (
          <div className="min-w-0 lg:col-span-1">
            <IncidentForm onRegistered={() => queryClient.invalidateQueries({ queryKey: porteriaKeys.incidents })} />
          </div>
        ) : null}

        {canSeeGate ? (
          <div className="min-w-0 lg:col-span-2">
            <Guarded id="porteria-visitors-title" title={esCO.porteria.visitors} error={visitors.error}>
              <DataTable<VisitorLog>
                title={esCO.porteria.visitors}
                caption={esCO.porteria.visitorsCaption}
                columns={[
                  { id: "visitor", header: esCO.porteria.colVisitor, cell: (row) => row.visitor_name },
                  { id: "entry", header: esCO.porteria.colEntry, cell: (row) => formatDateTime(row.checked_in_at) },
                ]}
                rows={visitors.data}
                getRowId={(row) => row.id}
                getSearchText={(row) => row.visitor_name}
                isLoading={visitors.isPending}
                isError={visitors.isError}
                onRetry={() => void visitors.refetch()}
                emptyMessage={esCO.porteria.visitorsEmpty}
              />
            </Guarded>
          </div>
        ) : null}

        {canReadIncidents ? (
          <div className="min-w-0 lg:col-span-2">
            <Guarded id="porteria-incidents-title" title={esCO.porteria.security} error={incidents.error}>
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
            </Guarded>
          </div>
        ) : null}

        {canSeeGate ? (
          <div className="min-w-0 lg:col-span-1">
            <Guarded id="porteria-parcels-title" title={esCO.porteria.parcels} error={parcels.error}>
              <DataTable<ParcelPending>
                title={esCO.porteria.parcels}
                caption={esCO.porteria.parcelsCaption}
                columns={[{ id: "unit", header: esCO.porteria.unit, cell: (row) => row.recipient_unit }]}
                rows={parcels.data}
                getRowId={(row) => row.id}
                getSearchText={(row) => row.recipient_unit}
                isLoading={parcels.isPending}
                isError={parcels.isError}
                onRetry={() => void parcels.refetch()}
                emptyMessage={esCO.porteria.parcelsEmpty}
              />
            </Guarded>
          </div>
        ) : null}
      </div>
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
  const serverError = mutation.isError ? errorMessage(mutation.error) : undefined;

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
            error={summaryError ?? serverError}
          >
            {(control) => (
              <Textarea
                {...control}
                rows={4}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                className="min-h-11"
              />
            )}
          </FormField>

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
          <StateMessage variant="error" message={errorMessage(error)} />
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
