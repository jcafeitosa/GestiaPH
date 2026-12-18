import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ApiError, shouldRetryQuery } from "@/api/client.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { agentesEs } from "@/locales/es-CO/agentes.ts";
import { agentesApi } from "../api.ts";
import { filterAgentsByOrigin, type ListOrigin } from "../view-model.ts";
import type { AgentStatus, AgentSummary } from "../types.ts";

const t = agentesEs;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });

const statusTone: Record<AgentStatus, Tone> = {
  activo: "success",
  pausado: "warning",
  archivado: "neutral",
};

/** Short label for the agent id link; the full id stays in the title attribute and on the detail page. */
function shortId(id: string): string {
  return id.slice(0, 8);
}

const columns: DataColumn<AgentSummary>[] = [
  {
    id: "agent",
    header: t.table.agent,
    cell: (row) => (
      <Link
        to={`/agentes/${row.id}`}
        title={row.id}
        className="font-medium text-foreground underline-offset-4 hover:underline"
      >
        {shortId(row.id)}
      </Link>
    ),
  },
  {
    id: "status",
    header: t.table.status,
    cell: (row) => <StatusBadge tone={statusTone[row.status]}>{t.statuses[row.status]}</StatusBadge>,
  },
  { id: "modules", header: t.table.modules, cell: (row) => row.modules.join(", ") },
  { id: "tools", header: t.table.tools, cell: (row) => row.tools.join(", ") },
  {
    id: "created",
    header: t.table.created,
    cell: (row) => dateFormat.format(new Date(row.createdAt)),
  },
];

/** Shared list for /agentes and its sub-pages. Data comes from the authenticated agents directory. */
export function AgentesListView({ origin }: { origin?: ListOrigin }) {
  const copy = origin ? t.lists[origin] : t.lists.all;
  const list = useQuery({
    queryKey: ["agentes", "list"],
    queryFn: () => agentesApi.listAgents(),
    retry: shouldRetryQuery,
  });

  // Error, loading and empty states are rendered by DataTable, the single path for this list.
  // 401 answers run the global unauthorized handler (session shell); 403 gets its own copy here.
  const rows = list.data ? filterAgentsByOrigin(list.data, origin) : undefined;
  const errorMessage =
    list.error instanceof ApiError && list.error.status === 403 ? t.forbidden : undefined;

  return (
    <section className="grid gap-6" aria-labelledby="agentes-title">
      <PageHeader title={copy.title} description={copy.description} />

      <DataTable
        title={t.table.title}
        description={t.table.description}
        caption={copy.caption}
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.id} ${row.modules.join(" ")} ${row.tools.join(" ")}`}
        isLoading={list.isPending}
        isError={list.isError}
        errorMessage={errorMessage}
        onRetry={errorMessage ? undefined : () => void list.refetch()}
        emptyMessage={origin === "modelo" ? t.lists.modelo.empty : t.table.empty}
      />
    </section>
  );
}
