import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import type { DocumentAccessEntry } from "../api.ts";

const t = documentosEs.accessLog;

const columns: DataColumn<DocumentAccessEntry>[] = [
  { id: "time", header: t.time, cell: (row) => formatDateTime(row.createdAt), sortValue: (row) => row.createdAt },
  {
    id: "action",
    header: t.action,
    cell: (row) => (row.action in t.actions ? t.actions[row.action as keyof typeof t.actions] : t.actionFallback),
  },
  { id: "actor", header: t.actor, cell: (row) => <span className="font-mono text-xs">{t.actorLabel(row.actorUserId)}</span> },
  { id: "version", header: t.version, cell: (row) => <span className="font-mono text-xs">{row.versionId ? row.versionId.slice(0, 8) : "—"}</span> },
];

/** Access log for director and revisor fiscal. Rows come from the API; the caller handles loading and errors. */
export function AccessLogCard({
  rows,
  isLoading,
  isError,
  onRetry,
}: {
  rows: DocumentAccessEntry[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  return (
    <DataTable
      title={t.title}
      description={t.description}
      caption={t.caption}
      columns={columns}
      rows={rows}
      getRowId={(row) => row.id}
      isLoading={isLoading}
      isError={isError}
      onRetry={onRetry}
      emptyMessage={t.empty}
      dense
    />
  );
}
