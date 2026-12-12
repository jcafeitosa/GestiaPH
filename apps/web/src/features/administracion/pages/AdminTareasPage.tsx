import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import { useActiveCopropertyId } from "@/auth/active-coproperty";
import { useActiveMembership } from "@/auth/session";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable";
import { PageHeader } from "@/components/app/PageHeader";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid";
import { StatCard } from "@/components/app/dashboard/StatCard";
import { StateMessage } from "@/components/app/StateMessage";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatDateTime } from "@/lib/format";
import { statusTone } from "@/lib/status-tones";
import { adminOperacionEs } from "@/locales/es-CO/admin-operacion";
import {
  fetchWorkTasks,
  patchWorkTaskStatus,
  type WorkTask,
  type WorkTaskStatus,
} from "@/features/administracion/reservas-tareas-api";
import {
  canChangeWorkTask,
  getWorkTaskStatusOptions,
  workTaskUpdateErrorMessage,
} from "@/features/administracion/work-task-ui";
import { Button } from "@/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

const t = adminOperacionEs.tareas;

const BOARD_STATUSES = ["todo", "in_progress", "in_review", "done", "blocked"] as const;

type View = "kanban" | "table";

const statusFilter: DataFilter<WorkTask> = {
  label: t.table.filterLabel,
  options: BOARD_STATUSES.map((value) => ({ value, label: t.status[value] })),
  getValue: (row) => row.status,
};

function fill(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, value),
    template,
  );
}

function dueLabel(dueAt: string | null): string {
  return dueAt ? formatDateTime(dueAt) : t.noDue;
}

function loadProblem(error: unknown): { message: string; retry: boolean } {
  if (error instanceof ApiError && error.status === 403) return { message: t.forbidden, retry: false };
  if (error instanceof ApiError && error.status === 501) return { message: t.notImplemented, retry: false };
  return { message: t.loadError, retry: true };
}

function isBoardStatus(value: string): value is (typeof BOARD_STATUSES)[number] {
  return BOARD_STATUSES.some((status) => status === value);
}

type StatusSelectProps = {
  task: WorkTask;
  disabled: boolean;
  onChange: (status: WorkTaskStatus) => void;
};

function StatusSelect({ task, disabled, onChange }: StatusSelectProps) {
  return (
    <Select
      value={task.status}
      disabled={disabled}
      onValueChange={(value) => {
        if (isBoardStatus(value) && value !== task.status) onChange(value);
      }}
    >
      <SelectTrigger
        aria-label={fill(t.changeStatusFor, { title: task.title })}
        className="min-h-11 w-full sm:min-h-8"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {getWorkTaskStatusOptions(task.status).map(({ status, disabled: optionDisabled }) => (
          <SelectItem key={status} value={status} disabled={optionDisabled}>
            {t.status[status]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const getSearchText = (row: WorkTask) => `${row.title} ${t.source[row.source_type]}`;

export default function AdminTareasPage() {
  const { active } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canChange = roles.some(canChangeWorkTask);
  const [view, setView] = useState<View>("kanban");
  const [announcement, setAnnouncement] = useState("");
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();

  const tasks = useQuery({
    queryKey: ["workforce-tasks", copropertyId],
    queryFn: fetchWorkTasks,
    enabled: copropertyId !== null,
  });
  const items = tasks.data?.items ?? [];

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: WorkTaskStatus }) =>
      patchWorkTaskStatus(id, status),
    onMutate: () => setAnnouncement(""),
    onSuccess: (_data, { id, status }) => {
      const task = items.find((row) => row.id === id);
      setAnnouncement(fill(t.updated, { title: task?.title ?? "", status: t.status[status] }));
      void queryClient.invalidateQueries({ queryKey: ["workforce-tasks", copropertyId] });
    },
  });

  const counts = tasks.data
    ? {
        total: items.length,
        enCurso: items.filter((row) => row.status === "in_progress").length,
        bloqueadas: items.filter((row) => row.status === "blocked").length,
        emergencia: items.filter((row) => row.priority === "emergency" && row.status !== "done").length,
      }
    : null;

  const changeStatus = (task: WorkTask) => (status: WorkTaskStatus) =>
    mutation.mutate({ id: task.id, status });

  const isSaving = (task: WorkTask) => mutation.isPending && mutation.variables?.id === task.id;

  const columns: DataColumn<WorkTask>[] = [
    { id: "titulo", header: t.columns.titulo, cell: (row) => row.title },
    {
      id: "prioridad",
      header: t.columns.prioridad,
      cell: (row) => (
        <StatusBadge tone={statusTone(row.priority)}>{t.priority[row.priority]}</StatusBadge>
      ),
    },
    {
      id: "estado",
      header: t.columns.estado,
      cell: (row) =>
        canChange ? (
          <StatusSelect task={row} disabled={isSaving(row)} onChange={changeStatus(row)} />
        ) : (
          <StatusBadge tone={statusTone(row.status)}>{t.status[row.status]}</StatusBadge>
        ),
    },
    { id: "vence", header: t.columns.vence, cell: (row) => dueLabel(row.due_at) },
    { id: "origen", header: t.columns.origen, cell: (row) => t.source[row.source_type] },
  ];

  const problem = tasks.isError ? loadProblem(tasks.error) : null;

  return (
    <div className="grid gap-6">
      <PageHeader title={t.title} description={t.description} />

      <DashboardGrid>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.total}
            value={String(counts?.total ?? t.placeholderValue)}
            hint={t.kpiHints.total}
            loading={tasks.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.enCurso}
            value={String(counts?.enCurso ?? t.placeholderValue)}
            hint={t.kpiHints.enCurso}
            loading={tasks.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.bloqueadas}
            value={String(counts?.bloqueadas ?? t.placeholderValue)}
            hint={t.kpiHints.bloqueadas}
            loading={tasks.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.emergencia}
            value={String(counts?.emergencia ?? t.placeholderValue)}
            hint={t.kpiHints.emergencia}
            loading={tasks.isLoading}
          />
        </DashboardItem>
      </DashboardGrid>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t.view.label} className="flex gap-2">
          <Button
            size="sm"
            variant={view === "kanban" ? "default" : "outline"}
            aria-pressed={view === "kanban"}
            onClick={() => setView("kanban")}
          >
            {t.view.kanban}
          </Button>
          <Button
            size="sm"
            variant={view === "table" ? "default" : "outline"}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            {t.view.table}
          </Button>
        </div>
        {!canChange && !problem ? (
          <p className="text-sm text-muted-foreground">{t.readOnly}</p>
        ) : null}
      </div>

      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {announcement}
      </p>
      {mutation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {workTaskUpdateErrorMessage(mutation.error, {
            invalidTransition: t.invalidTransition,
            updateError: t.updateError,
          })}
        </p>
      ) : null}

      {problem ? (
        <StateMessage
          variant="error"
          message={problem.message}
          {...(problem.retry ? { retryLabel: t.retry, onRetry: () => void tasks.refetch() } : {})}
        />
      ) : view === "table" ? (
        <DataTable
          caption={t.table.caption}
          columns={columns}
          rows={tasks.data?.items}
          getRowId={(row) => row.id}
          getSearchText={getSearchText}
          filter={statusFilter}
          isLoading={tasks.isPending}
          emptyMessage={t.empty}
        />
      ) : tasks.isPending ? (
        <p className="text-sm text-muted-foreground">{adminOperacionEs.common.loading}</p>
      ) : (
        <div className="grid gap-4">
          {items.length === 0 ? <StateMessage variant="empty" message={t.empty} /> : null}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {BOARD_STATUSES.map((status) => {
              const column = items.filter((row) => row.status === status);
              return (
                <section
                  key={status}
                  aria-labelledby={`tareas-col-${status}`}
                  className="flex flex-col gap-3 rounded-lg border bg-card p-3"
                >
                  <header className="flex items-center justify-between gap-2">
                    <h2 id={`tareas-col-${status}`} className="text-sm font-semibold">
                      {t.status[status]}
                    </h2>
                    <span className="text-xs text-muted-foreground">
                      {fill(t.columnCount, { count: String(column.length) })}
                    </span>
                  </header>
                  {column.length === 0 ? (
                    <p className="text-xs text-muted-foreground">{t.emptyColumn}</p>
                  ) : (
                    <ul className="grid gap-3">
                      {column.map((task) => (
                        <li key={task.id} className="grid gap-2 rounded-md border bg-background p-3">
                          <p className="text-sm font-medium">{task.title}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge tone={statusTone(task.priority)}>
                              {t.priority[task.priority]}
                            </StatusBadge>
                            <span className="text-xs text-muted-foreground">
                              {t.source[task.source_type]}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{dueLabel(task.due_at)}</p>
                          {canChange ? (
                            <StatusSelect
                              task={task}
                              disabled={isSaving(task)}
                              onChange={changeStatus(task)}
                            />
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
