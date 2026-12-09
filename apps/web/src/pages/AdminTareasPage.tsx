import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchWorkTasks } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";

export function AdminTareasPage() {
  const t = esCO.tareas;
  const tasks = useQuery({
    queryKey: ["workTasks"],
    queryFn: fetchWorkTasks,
  });

  return (
    <section className="page" aria-labelledby="tasks-title">
      <h1 id="tasks-title">{t.title}</h1>
      <p>
        <Link to="/admin">{esCO.admin.back}</Link>
      </p>
      <DevSessionPanel />
      <p>{t.lead}</p>
      {tasks.isError && (
        <p className="error" role="alert">
          {t.loadError}
        </p>
      )}
      {tasks.data && (
        <ul className="list-cards">
          {tasks.data.items.map((item) => (
            <li key={item.id} className="card">
              <strong>{item.title}</strong> —{" "}
              {esCO.labels.taskStatus[item.status]} (
              {esCO.labels.taskPriority[item.priority]})
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
