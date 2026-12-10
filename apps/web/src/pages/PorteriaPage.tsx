import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import {
  createSecurityIncident,
  fetchParcels,
  fetchSecurityIncidents,
  fetchVisitors,
} from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { formatDateTime } from "../lib/format.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

const visitorColumns: Column<{ id: string; visitor_name: string; checked_in_at: string }>[] = [
  { key: "visitor", header: "Visitante", render: (r) => r.visitor_name },
  { key: "entry", header: "Ingreso", render: (r) => formatDateTime(r.checked_in_at) },
];

type IncidentSeverity = keyof typeof esCO.labels.incidentSeverity;
type IncidentStatus = keyof typeof esCO.labels.incidentStatus;

const incidentColumns: Column<{ id: string; summary: string; severity: IncidentSeverity; status: IncidentStatus }>[] = [
  { key: "novelty", header: "Novedad", render: (r) => r.summary },
  { key: "severity", header: "Severidad", render: (r) => esCO.labels.incidentSeverity[r.severity] },
  { key: "status", header: "Estado", render: (r) => esCO.labels.incidentStatus[r.status] },
];

const parcelColumns: Column<{ id: string; recipient_unit: string }>[] = [
  { key: "unit", header: "Unidad", render: (r) => r.recipient_unit },
];

export function PorteriaPage() {
  const t = esCO.porteria;
  const qc = useQueryClient();
  const [kind, setKind] = useState("novedad");
  const [severity, setSeverity] = useState("medium");
  const [summary, setSummary] = useState("");
  const summaryId = useId();
  const summaryValid = summary.trim().length >= 5;
  const visitors = useQuery({
    queryKey: ["visitors"],
    queryFn: fetchVisitors,
  });
  const parcels = useQuery({
    queryKey: ["parcels"],
    queryFn: fetchParcels,
  });
  const incidents = useQuery({
    queryKey: ["securityIncidents"],
    queryFn: fetchSecurityIncidents,
  });
  const addIncident = useMutation({
    mutationFn: () =>
      createSecurityIncident({ kind, severity, summary: summary.trim() }),
    onSuccess: () => {
      setSummary("");
      void qc.invalidateQueries({ queryKey: ["securityIncidents"] });
    },
  });

  return (
    <section className="page" aria-labelledby="port-title">
      <h1 id="port-title">{t.title}</h1>
      <DevSessionPanel />
      <h2>{t.visitors}</h2>
      {visitors.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {visitors.isError && <StateMessage kind="error">{t.visitorsError}</StateMessage>}
      {visitors.data && (
        <DataTable
          caption={t.visitorsCaption}
          columns={visitorColumns}
          rows={visitors.data.items}
          rowKey={(row) => row.id}
          emptyText={t.visitorsEmpty}
        />
      )}
      <h2>{t.security}</h2>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (summaryValid) addIncident.mutate();
        }}
      >
        <label>
          {t.kind}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(esCO.labels.incidentKind).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t.severity}
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            {Object.entries(esCO.labels.incidentSeverity).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>
        <label htmlFor={summaryId}>{t.newIncident}</label>
        <input
          id={summaryId}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          minLength={5}
          aria-describedby={`${summaryId}-hint`}
          aria-invalid={summary.length > 0 && !summaryValid}
        />
        <p id={`${summaryId}-hint`} className="meta">
          {t.incidentHint}
        </p>
        <button type="submit" disabled={!summaryValid || addIncident.isPending}>
          {t.saveIncident}
        </button>
      </form>
      {addIncident.isError && (
        <p className="error" role="alert">
          {esCO.common.saveError}
        </p>
      )}
      {incidents.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {incidents.isError && <StateMessage kind="error">{t.incidentsError}</StateMessage>}
      {incidents.data && (
        <DataTable
          caption={t.incidentsCaption}
          columns={incidentColumns}
          rows={incidents.data.items}
          rowKey={(row) => row.id}
          emptyText={t.incidentsEmpty}
        />
      )}
      <h2>{t.parcels}</h2>
      {parcels.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {parcels.isError && <StateMessage kind="error">{t.parcelsError}</StateMessage>}
      {parcels.data && (
        <DataTable
          caption={t.parcelsCaption}
          columns={parcelColumns}
          rows={parcels.data.items}
          rowKey={(row) => row.id}
          emptyText={t.parcelsEmpty}
        />
      )}
    </section>
  );
}
