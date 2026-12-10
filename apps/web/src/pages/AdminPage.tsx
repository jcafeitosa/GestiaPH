import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import {
  createPqrs,
  fetchPqrs,
  fetchSacTickets,
} from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

type PqrsStatus = keyof typeof esCO.labels.pqrsStatus;
type SacStatus = keyof typeof esCO.labels.sacStatus;

const pqrsColumns: Column<{ id: string; subject: string; status: PqrsStatus }>[] = [
  { key: "subject", header: "Asunto", render: (r) => r.subject },
  { key: "status", header: "Estado", render: (r) => esCO.labels.pqrsStatus[r.status] },
];

const sacColumns: Column<{ id: string; subject: string; status: SacStatus }>[] = [
  { key: "subject", header: "Asunto", render: (r) => r.subject },
  { key: "status", header: "Estado", render: (r) => esCO.labels.sacStatus[r.status] },
];

export function AdminPage() {
  const t = esCO.admin;
  const qc = useQueryClient();
  const [subject, setSubject] = useState("");
  const subjectHintId = useId();
  const subjectValid = subject.trim().length >= 3;

  const pqrs = useQuery({
    queryKey: ["pqrs"],
    queryFn: fetchPqrs,
  });

  const sac = useQuery({
    queryKey: ["sac"],
    queryFn: fetchSacTickets,
  });

  const addPqrs = useMutation({
    mutationFn: () => createPqrs(subject.trim()),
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
        <Link to="/admin/planton">{t.plantonLink}</Link>
      </nav>
      <h2>{t.pqrs}</h2>
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (subjectValid) addPqrs.mutate();
        }}
      >
        <label htmlFor={subjectHintId}>{t.newPqrs}</label>
        <input
          id={subjectHintId}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          minLength={3}
          aria-describedby={`${subjectHintId}-hint`}
          aria-invalid={subject.length > 0 && !subjectValid}
        />
        <p id={`${subjectHintId}-hint`} className="meta">
          {t.pqrsHint}
        </p>
        <button type="submit" disabled={!subjectValid || addPqrs.isPending}>
          {t.save}
        </button>
      </form>
      {addPqrs.isError && (
        <p className="error" role="alert">
          {esCO.common.saveError}
        </p>
      )}
      {pqrs.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {pqrs.isError && <StateMessage kind="error">{esCO.common.loadError}</StateMessage>}
      {pqrs.data && (
        <DataTable
          caption={t.pqrsCaption}
          columns={pqrsColumns}
          rows={pqrs.data.items}
          rowKey={(row) => row.id}
          emptyText={t.pqrsEmpty}
        />
      )}
      <h2>{t.sac}</h2>
      {sac.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {sac.isError && <StateMessage kind="error">{esCO.common.loadError}</StateMessage>}
      {sac.data && (
        <DataTable
          caption={t.sacCaption}
          columns={sacColumns}
          rows={sac.data.items}
          rowKey={(row) => row.id}
          emptyText={t.sacEmpty}
        />
      )}
    </section>
  );
}
