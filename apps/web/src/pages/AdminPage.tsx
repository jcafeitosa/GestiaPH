import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import {
  createPqrs,
  fetchPqrs,
  fetchSacTickets,
} from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";

export function AdminPage() {
  const t = esCO.admin;
  const qc = useQueryClient();
  const [subject, setSubject] = useState("");

  const pqrs = useQuery({
    queryKey: ["pqrs"],
    queryFn: fetchPqrs,
  });

  const sac = useQuery({
    queryKey: ["sac"],
    queryFn: fetchSacTickets,
  });

  const addPqrs = useMutation({
    mutationFn: () => createPqrs(subject),
    onSuccess: () => {
      setSubject("");
      void qc.invalidateQueries({ queryKey: ["pqrs"] });
    },
  });

  return (
    <section className="page" aria-labelledby="admin-title">
      <h1 id="admin-title">{t.title}</h1>
      <DevSessionPanel />
      <nav className="subnav" aria-label={t.subnav}>
        <Link to="/admin/reservas">{t.reservasLink}</Link>
        <Link to="/admin/tareas">{t.tareasLink}</Link>
      </nav>
      <h2>{t.pqrs}</h2>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (subject.trim().length >= 3) addPqrs.mutate();
        }}
      >
        <label>
          {t.newPqrs}
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            minLength={3}
          />
        </label>
        <button type="submit">{t.save}</button>
      </form>
      {pqrs.data && (
        <ul className="list-cards">
          {pqrs.data.items.map((item) => (
            <li key={item.id} className="card">
              {item.subject} — {item.status} → {item.routed_to}
            </li>
          ))}
        </ul>
      )}
      <h2>{t.sac}</h2>
      {sac.data && (
        <ul className="list-cards">
          {sac.data.items.map((item, i) => (
            <li key={i} className="card">
              {(item as { subject: string }).subject}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}