import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FolderOpen, Upload } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateTime } from "@/lib/format.ts";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { useAssets, useFolders, type DocumentAsset } from "../api.ts";
import { DocumentStatusBadge } from "../components/DocumentStatusBadge.tsx";
import { UploadDocumentDialog } from "../components/UploadDocumentDialog.tsx";
import {
  DOCUMENT_STATUSES,
  editableCategories,
  hasStaffDocumentAccess,
  type DocumentCategory,
} from "../rules.ts";

const t = documentosEs.library;

const statusFilter: DataFilter<DocumentAsset> = {
  label: documentosEs.library.table.filterLabel,
  options: DOCUMENT_STATUSES.map((value) => ({ value, label: documentosEs.statuses[value] })),
  getValue: (row) => row.status,
};

const columns: DataColumn<DocumentAsset>[] = [
  {
    id: "title",
    header: t.table.title,
    cell: (row) => <span className="font-medium">{row.title}</span>,
    sortValue: (row) => row.title,
  },
  {
    id: "category",
    header: t.table.category,
    cell: (row) => documentosEs.categories[row.category],
    sortValue: (row) => row.category,
  },
  { id: "status", header: t.table.status, cell: (row) => <DocumentStatusBadge status={row.status} /> },
  {
    id: "version",
    header: t.table.version,
    cell: (row) => (row.currentVersion ? t.table.versionValue(row.currentVersion.versionNo) : t.table.noVersion),
    sortValue: (row) => row.currentVersion?.versionNo ?? 0,
  },
  {
    id: "updated",
    header: t.table.updated,
    cell: (row) => formatDateTime(row.updatedAt),
    sortValue: (row) => row.updatedAt,
  },
];

type LocationFeedback = { feedback?: string };

export default function DocumentosPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canUpload = editableCategories(roles).length > 0;
  const [category, setCategory] = useState<DocumentCategory | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const feedbackKey = (location.state as LocationFeedback | null)?.feedback;

  const folders = useFolders();
  const assets = useAssets(category);

  if (membershipsPending) return <LibrarySkeleton />;
  if (membershipsError || (active !== null && !hasStaffDocumentAccess(roles))) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? t.loadError : t.forbidden} />
      </div>
    );
  }
  if (active === null) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="empty" message={documentosEs.library.forbidden} />
      </div>
    );
  }

  const folderLabel = category ? documentosEs.categories[category] : t.folders.all;
  const assetsError = assets.error instanceof ApiError && assets.error.status === 403;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canUpload ? (
            <Button type="button" className="min-h-11 sm:min-h-8" onClick={() => setUploadOpen(true)}>
              <Upload aria-hidden />
              {t.upload}
            </Button>
          ) : undefined
        }
      />

      {feedbackKey && (
        <Alert>
          <AlertDescription>{feedbackMessage(feedbackKey)}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderOpen aria-hidden className="size-4 text-muted-foreground" />
              {t.folders.title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {folders.isPending && (
              <div className="space-y-2">
                <Skeleton className="h-9 w-full" />
                <Skeleton className="h-9 w-full" />
              </div>
            )}
            {folders.isError && <StateMessage variant="error" message={t.folders.loadError} retryLabel={t.retry} onRetry={() => folders.refetch()} />}
            {folders.data && (
              <nav aria-label={t.folders.caption}>
                <ul className="grid gap-1">
                  <li>
                    <FolderButton active={category === null} onClick={() => setCategory(null)}>
                      {t.folders.all}
                    </FolderButton>
                  </li>
                  {folders.data.map((folder) => (
                    <li key={folder.id}>
                      <FolderButton active={category === folder.category} onClick={() => setCategory(folder.category)}>
                        {documentosEs.categories[folder.category] ?? folder.name}
                      </FolderButton>
                    </li>
                  ))}
                </ul>
                {folders.data.length === 0 && <p className="pt-2 text-sm text-muted-foreground">{t.folders.empty}</p>}
              </nav>
            )}
          </CardContent>
        </Card>

        <div className="min-w-0">
          <DataTable
            title={folderLabel}
            caption={t.table.caption}
            columns={columns}
            rows={assets.data?.items}
            getRowId={(row) => row.id}
            getSearchText={(row) => `${row.title} ${documentosEs.categories[row.category]}`}
            filter={statusFilter}
            isLoading={assets.isPending}
            isError={assets.isError && !assetsError}
            onRetry={() => assets.refetch()}
            emptyMessage={category ? t.table.emptyFolder : t.table.empty}
            onRowClick={(row) => navigate(`/documentos/${row.id}`)}
            columnToggle
          />
          {assetsError && <StateMessage variant="error" message={t.forbidden} />}
        </div>
      </div>

      {canUpload && (
        <UploadDocumentDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          mode="create"
          categories={editableCategories(roles)}
          onDone={(assetId) => {
            setUploadOpen(false);
            navigate(`/documentos/${assetId}`, { state: { feedback: "uploaded" } });
          }}
        />
      )}
    </div>
  );
}

function feedbackMessage(key: string): string {
  const messages: Record<string, string> = t.feedback;
  return Object.hasOwn(messages, key) ? messages[key] : t.feedback.updated;
}

function FolderButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        "flex w-full min-h-11 items-center rounded-md px-3 text-left text-sm transition-colors sm:min-h-9 " +
        (active ? "bg-secondary font-medium text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")
      }
    >
      {children}
    </button>
  );
}

function LibrarySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <PageHeader title={t.title} description={t.description} />
      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    </div>
  );
}
