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
      {visitors.isError && (
        <p className="error" role="alert">
          {t.visitorsError}
        </p>
      )}
      {visitors.data && (
        <ul className="list-cards">
          {visitors.data.items.map((row) => (
            <li key={row.id} className="card">
              {row.visitor_name} — {formatDateTime(row.checked_in_at)}
            </li>
          ))}
        </ul>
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
      {incidents.isError && (
        <p className="error" role="alert">
          {t.incidentsError}
        </p>
      )}
      {incidents.data && (
        <ul className="list-cards">
          {incidents.data.items.map((item) => (
            <li key={item.id} className="card">
              {item.summary} — {esCO.labels.incidentSeverity[item.severity]} /{" "}
              {esCO.labels.incidentStatus[item.status]}
            </li>
          ))}
        </ul>
      )}
      <h2>{t.parcels}</h2>
      {parcels.isError && (
        <p className="error" role="alert">
          {t.parcelsError}
        </p>
      )}
      {parcels.data && (
        <ul className="list-cards">
          {parcels.data.items.map((row) => (
            <li key={row.id} className="card">
              {t.unit} {row.recipient_unit}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
