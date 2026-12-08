import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import {
  createSecurityIncident,
  fetchParcels,
  fetchSecurityIncidents,
  fetchVisitors,
} from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";

export function PorteriaPage() {
  const t = esCO.porteria;
  const qc = useQueryClient();
  const [summary, setSummary] = useState("");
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
      createSecurityIncident({
        kind: "novedad",
        severity: "medium",
        summary,
      }),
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
      {visitors.data && (
        <ul className="list-cards">
          {visitors.data.items.map((item, i) => {
            const row = item as { visitor_name: string; checked_in_at: string };
            return (
              <li key={i} className="card">
                {row.visitor_name} — {row.checked_in_at}
              </li>
            );
          })}
        </ul>
      )}
      <h2>{t.security}</h2>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (summary.trim().length >= 5) addIncident.mutate();
        }}
      >
        <label>
          {t.newIncident}
          <input
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            minLength={5}
          />
        </label>
        <button type="submit">{t.saveIncident}</button>
      </form>
      {incidents.data && (
        <ul className="list-cards">
          {incidents.data.items.map((item) => (
            <li key={item.id} className="card">
              {item.summary} — {item.severity} / {item.status}
            </li>
          ))}
        </ul>
      )}
      <h2>{t.parcels}</h2>
      {parcels.data && (
        <ul className="list-cards">
          {parcels.data.items.map((item, i) => {
            const row = item as { recipient_unit: string };
            return (
              <li key={i} className="card">
                {t.unit} {row.recipient_unit}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}