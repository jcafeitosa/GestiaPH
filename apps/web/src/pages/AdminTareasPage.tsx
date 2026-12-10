import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchWorkTasks } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

type TaskStatus = keyof typeof esCO.labels.taskStatus;
type TaskPriority = keyof typeof esCO.labels.taskPriority;

const taskColumns: Column<{ id: string; title: string; status: TaskStatus; priority: TaskPriority }>[] = [
  { key: "task", header: esCO.tareas.colTask, render: (r) => r.title },
  { key: "status", header: esCO.tareas.colStatus, render: (r) => esCO.labels.taskStatus[r.status] },
  { key: "priority", header: esCO.tareas.colPriority, render: (r) => esCO.labels.taskPriority[r.priority] },
];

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
      {tasks.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {tasks.isError && <StateMessage kind="error">{t.loadError}</StateMessage>}
      {tasks.data && (
        <DataTable
          caption={t.caption}
          columns={taskColumns}
          rows={tasks.data.items}
          rowKey={(row) => row.id}
          emptyText={t.empty}
        />
      )}
    </section>
  );
}
