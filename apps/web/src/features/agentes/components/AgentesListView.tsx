import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import type { Tone } from "@/lib/status-tones.ts";
import { agentesEs } from "@/locales/es-CO/agentes.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { agentesApi } from "../api.ts";
import { filterAgentsByOrigin, showExampleDataNotice, type ListOrigin } from "../view-model.ts";
import type { AgentStatus, AgentSummary } from "../types.ts";

const t = agentesEs;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });

const statusTone: Record<AgentStatus, Tone> = {
  activo: "success",
  pausado: "warning",
  archivado: "neutral",
};

const columns: DataColumn<AgentSummary>[] = [
  {
    id: "name",
    header: t.table.name,
    cell: (row) => (
      <Link to={`/agentes/${row.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
        {row.name}
      </Link>
    ),
  },
  { id: "origin", header: t.table.origin, cell: (row) => t.origins[row.origin] },
  { id: "cargo", header: t.table.cargo, cell: (row) => row.cargo },
  { id: "supervisor", header: t.table.supervisor, cell: (row) => row.supervisor },
  {
    id: "status",
    header: t.table.status,
    cell: (row) => <StatusBadge tone={statusTone[row.status]}>{t.statuses[row.status]}</StatusBadge>,
  },
  {
    id: "updated",
    header: t.table.updated,
    cell: (row) => dateFormat.format(new Date(row.updatedAt)),
  },
];

/** Shared list for /agentes and its origin-filtered sub-pages. Data comes from the agents API (mock for now). */
export function AgentesListView({ origin }: { origin?: ListOrigin }) {
  const copy = origin ? t.lists[origin] : t.lists.all;
  const list = useQuery({
    queryKey: ["agentes", "list"],
    queryFn: () => agentesApi.listAgents(),
  });

  // Error, loading and empty states are rendered by DataTable, the single path for this list.
  const rows = list.data ? filterAgentsByOrigin(list.data, origin) : undefined;

  return (
    <section className="grid gap-6" aria-labelledby="agentes-title">
      <PageHeader title={copy.title} description={copy.description} />

      {showExampleDataNotice() && (
        <Alert>
          <AlertDescription>{t.mockNotice}</AlertDescription>
        </Alert>
      )}

      <DataTable
        title={t.table.title}
        description={t.table.description}
        caption={copy.caption}
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.name} ${row.cargo}`}
        isLoading={list.isPending}
        isError={list.isError}
        onRetry={() => void list.refetch()}
        emptyMessage={t.table.empty}
      />
    </section>
  );
}
