import { useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Download, Send, Undo2, CheckCheck, Archive, Megaphone, FilePlus2 } from "lucide-react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateTime } from "@/lib/format.ts";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs.tsx";
import {
  approveAsset,
  archiveAsset,
  publishAsset,
  returnToDraft,
  startDownload,
  submitForReview,
  useAccessLog,
  useAsset,
  useAssetMutation,
  type DocumentAsset,
  type DocumentVersion,
} from "../api.ts";
import { AccessLogCard } from "../components/AccessLogCard.tsx";
import { ApproveDocumentDialog } from "../components/ApproveDocumentDialog.tsx";
import { DocumentStatusBadge } from "../components/DocumentStatusBadge.tsx";
import { SignatureGateCard } from "../components/SignatureGateCard.tsx";
import { UploadDocumentDialog } from "../components/UploadDocumentDialog.tsx";
import {
  assetActions,
  canDownloadAsset,
  canRequestSignature,
  canViewAccessLog,
  hasStaffDocumentAccess,
  type AssetAction,
} from "../rules.ts";

const t = documentosEs.detail;
const actionLabel = documentosEs.actions;

type Feedback = { tone: "success" | "error"; message: string };

const ACTION_ICON = {
  submit_review: Send,
  return_draft: Undo2,
  approve: CheckCheck,
  publish: Megaphone,
  new_version: FilePlus2,
  archive: Archive,
} satisfies Record<AssetAction, typeof Send>;

const versionColumns: DataColumn<DocumentVersion>[] = [
  { id: "version", header: t.versionColumns.version, cell: (row) => `v${row.versionNo}` },
  { id: "file", header: t.versionColumns.file, cell: (row) => row.fileName ?? "—" },
  { id: "size", header: t.versionColumns.size, cell: (row) => formatBytes(row.sizeBytes) },
  { id: "uploaded", header: t.versionColumns.uploaded, cell: (row) => formatDateTime(row.createdAt) },
];

export default function DocumentoDetailPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const allowed = active !== null && hasStaffDocumentAccess(roles);
  const asset = useAsset(id);
  const showAccessLog = allowed && canViewAccessLog(roles);
  const accessLog = useAccessLog(id, showAccessLog);

  const [feedback, setFeedback] = useState<Feedback | null>(
    (location.state as { feedback?: string } | null)?.feedback === "uploaded"
      ? { tone: "success", message: documentosEs.library.feedback.uploaded }
      : null,
  );
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"publish" | "archive" | null>(null);
  const [versionOpen, setVersionOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const mutation = useAssetMutation(async (step: { action: AssetAction; approvalId?: string; versionId?: string }) => {
    switch (step.action) {
      case "submit_review":
        return submitForReview(id);
      case "return_draft":
        return returnToDraft(id);
      case "approve":
        return approveAsset(id, step.approvalId ?? "");
      case "publish":
        return publishAsset(id, step.versionId ?? "");
      case "archive":
        return archiveAsset(id);
      case "new_version":
        throw new Error("new_version uses the upload dialog");
    }
  });

  if (membershipsPending) return <DetailSkeleton />;
  // Checked before the asset query: with no active coproperty that query stays disabled and never settles.
  if (membershipsError || !allowed) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage variant="error" message={membershipsError ? t.loadError : t.forbidden} />
      </div>
    );
  }
  if (asset.isPending) return <DetailSkeleton />;
  if (asset.isError) {
    const notFound = asset.error instanceof ApiError && asset.error.status === 404;
    const forbidden = asset.error instanceof ApiError && asset.error.status === 403;
    const message = notFound ? t.notFound : forbidden ? t.forbidden : t.loadError;
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage variant="error" message={message} retryLabel={t.retry} onRetry={notFound || forbidden ? undefined : () => asset.refetch()} />
      </div>
    );
  }

  const doc: DocumentAsset = asset.data;
  const actions = assetActions(roles, doc);
  const canDownload = canDownloadAsset(roles, doc);
  const version = doc.currentVersion;

  function runAction(action: AssetAction, extra: { approvalId?: string; versionId?: string } = {}) {
    setFeedback(null);
    mutation.mutate(
      { action, ...extra },
      {
        onSuccess: () => {
          setFeedback({ tone: "success", message: feedbackFor(action) });
          setApproveOpen(false);
          setConfirm(null);
        },
        onError: (err) => {
          const message = errorMessage(err);
          if (action === "approve") setApproveError(message);
          else {
            setFeedback({ tone: "error", message });
            setConfirm(null);
          }
        },
      },
    );
  }

  async function handleDownload() {
    setDownloading(true);
    setFeedback(null);
    try {
      await startDownload(doc.id);
      setFeedback({ tone: "success", message: t.downloadStarted });
    } catch (err) {
      setFeedback({ tone: "error", message: err instanceof ApiError ? errorMessage(err) : t.downloadError });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      <PageHeader
        title={doc.title}
        description={`${documentosEs.categories[doc.category]} · ${version ? `v${version.versionNo}` : t.noVersion}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DocumentStatusBadge status={doc.status} />
            {canDownload && version && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={handleDownload} disabled={downloading}>
                <Download aria-hidden />
                {downloading ? t.downloading : t.download}
              </Button>
            )}
          </div>
        }
      />

      {feedback && (
        <Alert variant={feedback.tone === "error" ? "destructive" : "default"} role={feedback.tone === "error" ? "alert" : "status"}>
          <AlertDescription>{feedback.message}</AlertDescription>
        </Alert>
      )}

      {actions.length > 0 && (
        <section aria-label={t.actionsLabel} className="flex flex-wrap gap-2">
          {actions.map(({ action, enabled }) => {
            const Icon = ACTION_ICON[action];
            const disabled = !enabled || mutation.isPending || (action === "publish" && version === null);
            const onClick = () => {
              if (action === "approve") {
                setApproveError(null);
                setApproveOpen(true);
              } else if (action === "publish") setConfirm("publish");
              else if (action === "archive") setConfirm("archive");
              else if (action === "new_version") setVersionOpen(true);
              else runAction(action);
            };
            return (
              <div key={action} className="flex flex-col gap-1">
                <Button
                  type="button"
                  variant={action === "archive" ? "outline" : "default"}
                  className="min-h-11 sm:min-h-8"
                  disabled={disabled}
                  aria-describedby={!enabled ? `hint-${action}` : undefined}
                  onClick={onClick}
                >
                  <Icon aria-hidden />
                  {actionLabel[action]}
                </Button>
                {!enabled && (
                  <span id={`hint-${action}`} className="text-xs text-muted-foreground">
                    {actionLabel.disabledHint[action]}
                  </span>
                )}
              </div>
            );
          })}
        </section>
      )}

      <Tabs defaultValue="summary" className="gap-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="summary">{t.summary}</TabsTrigger>
          <TabsTrigger value="versions">{t.versions}</TabsTrigger>
          {canRequestSignature(roles) && <TabsTrigger value="signatures">{t.signatures}</TabsTrigger>}
          {showAccessLog && <TabsTrigger value="access">{t.accessLog}</TabsTrigger>}
        </TabsList>

        <TabsContent value="summary">
          <Card>
            <CardContent className="pt-6">
              <dl className="grid gap-4 sm:grid-cols-2">
                <Meta label={t.meta.category} value={documentosEs.categories[doc.category]} />
                <Meta label={t.meta.status} value={<DocumentStatusBadge status={doc.status} />} />
                <Meta label={t.meta.version} value={version ? `v${version.versionNo}` : t.noVersion} />
                <Meta label={t.meta.mime} value={version?.mimeType ?? "—"} />
                <Meta label={t.meta.size} value={version ? formatBytes(version.sizeBytes) : "—"} />
                <Meta
                  label={t.meta.sha256}
                  value={version ? <span className="font-mono text-xs break-all">{version.sha256}</span> : "—"}
                />
                <Meta label={t.meta.created} value={formatDateTime(doc.createdAt)} />
                <Meta label={t.meta.updated} value={formatDateTime(doc.updatedAt)} />
                <Meta
                  label={t.meta.approval}
                  value={doc.approvalId ? <span className="font-mono text-xs break-all">{doc.approvalId}</span> : t.meta.noApproval}
                />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="versions" className="grid gap-3">
          <p className="text-sm text-muted-foreground">{t.versionsNote}</p>
          <DataTable
            title={t.versionsTitle}
            caption={t.versionsTitle}
            columns={versionColumns}
            rows={version ? [version] : []}
            getRowId={(row) => row.id}
            emptyMessage={t.noVersion}
            dense
          />
        </TabsContent>

        {canRequestSignature(roles) && (
          <TabsContent value="signatures">
            <SignatureGateCard />
          </TabsContent>
        )}

        {showAccessLog && (
          <TabsContent value="access">
            <AccessLogCard
              rows={accessLog.data?.items}
              isLoading={accessLog.isPending}
              isError={accessLog.isError}
              onRetry={() => accessLog.refetch()}
            />
          </TabsContent>
        )}
      </Tabs>

      <ApproveDocumentDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        pending={mutation.isPending && mutation.variables?.action === "approve"}
        done={false}
        serverError={approveError}
        onApprove={(approvalId) => runAction("approve", { approvalId })}
      />

      <ConfirmDialog
        open={confirm === "publish"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={documentosEs.publish.title}
        description={documentosEs.publish.description}
        confirmLabel={documentosEs.publish.confirm}
        cancelLabel={documentosEs.upload.cancel}
        pending={mutation.isPending}
        onConfirm={() => version && runAction("publish", { versionId: version.id })}
      />

      <ConfirmDialog
        open={confirm === "archive"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={documentosEs.archive.title}
        description={documentosEs.archive.description}
        confirmLabel={documentosEs.archive.confirm}
        cancelLabel={documentosEs.upload.cancel}
        pending={mutation.isPending}
        destructive
        onConfirm={() => runAction("archive")}
      />

      {actions.some((a) => a.action === "new_version") && (
        <UploadDocumentDialog
          open={versionOpen}
          onOpenChange={setVersionOpen}
          mode="version"
          assetId={doc.id}
          onDone={() => {
            setVersionOpen(false);
            setFeedback({ tone: "success", message: documentosEs.library.feedback.versionUploaded });
            void asset.refetch();
          }}
        />
      )}
    </div>
  );
}

function feedbackFor(action: AssetAction): string {
  const feedback = documentosEs.library.feedback;
  switch (action) {
    case "publish":
      return feedback.published;
    case "approve":
      return feedback.approved;
    case "archive":
      return feedback.archived;
    default:
      return feedback.updated;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="grid gap-1">
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value}</dd>
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/documentos" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground sm:min-h-8">
      <ArrowLeft aria-hidden className="size-4" />
      {t.back}
    </Link>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <BackLink />
      <p className="sr-only">{t.loading}</p>
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
