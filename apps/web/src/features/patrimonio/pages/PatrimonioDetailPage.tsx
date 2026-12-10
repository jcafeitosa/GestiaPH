import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText, Link2, PencilLine, ShieldOff, Wrench } from "lucide-react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly, formatDateTime } from "@/lib/format.ts";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import {
  useActivity,
  useAsset,
  useDocumentLinks,
  useLinkDocument,
  useLinkWork,
  useUnlinkDocument,
  useUpdateAsset,
  useWorkLinks,
  newIdempotencyKey,
  type ActivityEntry,
  type DocumentLink,
  type WorkLink,
} from "../api.ts";
import { AssetFormDialog } from "../components/AssetFormDialog.tsx";
import { AssetStatusBadge } from "../components/AssetStatusBadge.tsx";
import { DecommissionDialog } from "../components/DecommissionDialog.tsx";
import { LinkDialog } from "../components/LinkDialog.tsx";
import { CHANGEABLE_STATUSES, can, canMoveStatus, isDecommissioned, type AssetStatus, type ChangeableStatus } from "../rules.ts";
import { formatMinor } from "../format.ts";

const t = patrimonioEs;
const d = patrimonioEs.detail;

type LocationFeedback = { feedback?: string };

export default function PatrimonioDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const feedbackKey = (location.state as LocationFeedback | null)?.feedback;
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const allowed = can(roles, "view");

  const asset = useAsset(id);
  const activity = useActivity(id, can(roles, "history") && allowed);
  const work = useWorkLinks(id);
  const documents = useDocumentLinks(id);

  const [editOpen, setEditOpen] = useState(false);
  const [decommissionOpen, setDecommissionOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  const [documentOpen, setDocumentOpen] = useState(false);

  if (membershipsPending) return <DetailSkeleton />;
  if (membershipsError || active === null || !allowed) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? t.loadError : t.forbidden} />
      </div>
    );
  }

  if (asset.isPending) return <DetailSkeleton />;
  if (asset.isError) {
    const notFound = asset.error instanceof ApiError && asset.error.status === 404;
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <StateMessage
          variant="error"
          message={notFound ? t.errors.notFound : t.loadError}
          retryLabel={notFound ? undefined : t.retry}
          onRetry={notFound ? undefined : () => asset.refetch()}
        />
      </div>
    );
  }

  const record = asset.data;
  const decommissioned = isDecommissioned(record.status);
  const canEdit = can(roles, "edit") && !decommissioned;
  const canDecommission = can(roles, "decommission") && !decommissioned;
  const canStatus = can(roles, "changeStatus") && !decommissioned;
  const canWork = can(roles, "linkWork");
  const canDocument = can(roles, "linkDocument");
  const canValue = can(roles, "value") && record.value !== undefined;

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      <PageHeader
        title={record.name}
        description={`${record.assetCode} · ${t.categories[record.category]} · ${record.locationZone}`}
        actions={
          <>
            {canEdit && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => setEditOpen(true)}>
                <PencilLine aria-hidden />
                {t.actions.edit}
              </Button>
            )}
            {canDecommission && (
              <Button type="button" variant="destructive" className="min-h-11 sm:min-h-8" onClick={() => setDecommissionOpen(true)}>
                <ShieldOff aria-hidden />
                {t.actions.decommission}
              </Button>
            )}
          </>
        }
      />

      {feedbackKey && (
        <Alert>
          <AlertDescription>{feedbackMessage(feedbackKey)}</AlertDescription>
        </Alert>
      )}

      {decommissioned && (
        <Alert>
          <AlertDescription>
            {d.decommissionedNote(record.decommissionedAt ? formatDateOnly(record.decommissionedAt) : "—")}
            {record.decommissionReason ? ` ${record.decommissionReason}` : ""}{" "}
            {record.decommissionCouncilApprovalId ? d.councilConfirmed : d.councilNotConfirmed}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{d.data}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Field label={t.list.code}>
                <span className="font-mono text-xs">{record.assetCode}</span>
              </Field>
              <Field label={t.list.status}>
                <AssetStatusBadge status={record.status} />
              </Field>
              <Field label={t.form.category}>{t.categories[record.category]}</Field>
              <Field label={t.form.zone}>{record.locationZone}</Field>
              <Field label={t.form.installDate}>{record.installDate ? formatDateOnly(record.installDate) : "—"}</Field>
              <Field label={t.form.warrantyUntil}>{record.warrantyUntil ? formatDateOnly(record.warrantyUntil) : "—"}</Field>
              <Field label={t.form.responsible}>{record.responsibleStaffId ?? "—"}</Field>
              <Field label={t.form.vendor}>{record.vendorId ?? "—"}</Field>
            </dl>
            {canValue && record.value && (
              <div className="mt-6 rounded-lg border border-border p-4">
                <p className="text-sm font-medium">
                  {t.value.label} <span className="text-xs text-muted-foreground">({t.value.badge})</span>
                </p>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <Field label={t.form.valueRef}>
                    {record.value.valueRefMinor != null ? formatMinor(record.value.valueRefMinor) : t.value.none}
                  </Field>
                  <Field label={t.form.acquisitionValue}>
                    {record.value.acquisitionValueMinor != null ? formatMinor(record.value.acquisitionValueMinor) : t.value.none}
                  </Field>
                  <Field label={t.form.usefulLife}>
                    {record.value.usefulLifeMonths != null ? `${record.value.usefulLifeMonths}` : "—"}
                  </Field>
                  <Field label={t.list.value}>{record.value.currencyCode ?? "—"}</Field>
                </dl>
                <p className="mt-3 text-xs text-muted-foreground">{t.value.hint}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {canStatus && <StatusCard assetId={record.id} current={record.status} />}
      </div>

      {can(roles, "history") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{d.history}</CardTitle>
          </CardHeader>
          <CardContent>
            <DataTable
              caption={d.history}
              columns={historyColumns}
              rows={activity.data?.items}
              getRowId={(row) => row.id}
              getSearchText={(row) => `${row.changeType} ${row.fieldName ?? ""}`}
              isLoading={activity.isPending}
              isError={activity.isError}
              onRetry={() => activity.refetch()}
              emptyMessage={d.historyEmpty}
              pageSize={10}
              dense
            />
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-base">{d.service}</CardTitle>
              <CardDescription>{d.serviceEmpty}</CardDescription>
            </div>
            {canWork && !decommissioned && (
              <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setWorkOpen(true)}>
                <Wrench aria-hidden />
                {t.actions.linkWork}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <WorkList items={work.data?.items ?? []} loading={work.isPending} error={work.isError} onRetry={() => work.refetch()} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="text-base">{d.documents}</CardTitle>
              <CardDescription>{d.documentsHint}</CardDescription>
            </div>
            {canDocument && !decommissioned && (
              <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setDocumentOpen(true)}>
                <Link2 aria-hidden />
                {t.actions.linkDocument}
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <DocumentList
              assetId={record.id}
              items={documents.data?.items ?? []}
              loading={documents.isPending}
              error={documents.isError}
              onRetry={() => documents.refetch()}
              canUnlink={canDocument && !decommissioned}
            />
          </CardContent>
        </Card>
      </div>

      <AssetFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        asset={record}
        onDone={() => {
          setEditOpen(false);
        }}
      />
      <DecommissionDialog
        open={decommissionOpen}
        onOpenChange={setDecommissionOpen}
        assetId={record.id}
        onDone={() => {
          setDecommissionOpen(false);
          navigate(`/patrimonio/activos/${record.id}`, { replace: true, state: { feedback: "decommissioned" } });
        }}
      />
      {canWork && (
        <LinkWorkDialog open={workOpen} onOpenChange={setWorkOpen} assetId={record.id} />
      )}
      {canDocument && (
        <LinkDocumentDialog open={documentOpen} onOpenChange={setDocumentOpen} assetId={record.id} />
      )}
    </div>
  );
}

function feedbackMessage(key: string): string {
  const messages: Record<string, string> = t.feedback;
  return Object.hasOwn(messages, key) ? messages[key] : t.feedback.updated;
}

function BackLink() {
  return (
    <Link to="/patrimonio" className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft aria-hidden className="size-4" />
      {d.back}
    </Link>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

const historyColumns: DataColumn<ActivityEntry>[] = [
  { id: "when", header: d.when, cell: (row) => formatDateTime(row.createdAt), sortValue: (row) => row.createdAt },
  { id: "type", header: d.changeTypeHeader, cell: (row) => d.changeType[row.changeType] },
  {
    id: "field",
    header: d.field,
    cell: (row) => (row.fieldName ? (d.fields[row.fieldName as keyof typeof d.fields] ?? row.fieldName) : "—"),
  },
  { id: "from", header: d.from, cell: (row) => row.fromValue ?? "—" },
  { id: "to", header: d.to, cell: (row) => row.toValue ?? "—" },
];

function WorkList({ items, loading, error, onRetry }: { items: WorkLink[]; loading: boolean; error: boolean; onRetry: () => void }) {
  if (loading) return <Skeleton className="h-10 w-full" />;
  if (error) return <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={onRetry} />;
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{d.serviceEmpty}</p>;
  return (
    <ul className="grid gap-2 text-sm">
      {items.map((link) => (
        <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
          <span className="font-medium">{link.title}</span>
          <span className="text-muted-foreground">
            {link.status} · {link.dueAt ? `${d.workDue} ${formatDateOnly(link.dueAt)}` : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function DocumentList({
  assetId,
  items,
  loading,
  error,
  onRetry,
  canUnlink,
}: {
  assetId: string;
  items: DocumentLink[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  canUnlink: boolean;
}) {
  const unlink = useUnlinkDocument(assetId);
  const [serverError, setServerError] = useState<string | null>(null);
  if (loading) return <Skeleton className="h-10 w-full" />;
  if (error) return <StateMessage variant="error" message={t.loadError} retryLabel={t.retry} onRetry={onRetry} />;
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{d.documentsEmpty}</p>;
  return (
    <div className="grid gap-2">
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <ul className="grid gap-2 text-sm">
        {items.map((link) => (
          <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3">
            <span className="flex items-center gap-2 font-mono text-xs">
              <FileText aria-hidden className="size-4 text-muted-foreground" />
              {link.documentAssetId}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-muted-foreground">{d.linkedOn(formatDateOnly(link.linkedAt))}</span>
              <Link to={`/documentos/${encodeURIComponent(link.documentAssetId)}`} className="text-sm underline underline-offset-4">
                {d.openDocument}
              </Link>
              {canUnlink && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 sm:min-h-8"
                  disabled={unlink.isPending}
                  onClick={() =>
                    unlink.mutate(link.id, {
                      onError: (err) => setServerError(errorMessage(err)),
                      onSuccess: () => setServerError(null),
                    })
                  }
                >
                  {t.actions.unlink}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatusCard({ assetId, current }: { assetId: string; current: AssetStatus }) {
  const update = useUpdateAsset(assetId);
  const [target, setTarget] = useState<ChangeableStatus | "">("");
  const [serverError, setServerError] = useState<string | null>(null);
  const options = CHANGEABLE_STATUSES.filter((s) => canMoveStatus(current, s));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!target) return;
    setServerError(null);
    update.mutate(
      { status: target },
      {
        onSuccess: () => setTarget(""),
        onError: (err) => setServerError(errorMessage(err)),
      },
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.staffStatus.title}</CardTitle>
        <CardDescription>{t.form.statusHint}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3">
          <label htmlFor="asset-status" className="text-sm font-medium">
            {t.form.statusLabel}
          </label>
          <NativeSelect
            id="asset-status"
            className="min-h-11 w-full sm:min-h-8"
            value={target}
            onChange={(e) => setTarget(e.target.value as ChangeableStatus | "")}
          >
            <NativeSelectOption value="">--</NativeSelectOption>
            {options.map((s) => (
              <NativeSelectOption key={s} value={s}>
                {t.statuses[s]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {serverError && (
            <p role="alert" className="text-sm text-destructive">
              {serverError}
            </p>
          )}
          <div>
            <SubmitButton
              className="min-h-11 sm:min-h-8"
              pending={update.isPending}
              done={update.isSuccess && target === ""}
              pendingLabel={t.actions.saving}
              doneLabel={t.staffStatus.updated}
              disabled={!target}
            >
              {t.staffStatus.submit}
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function LinkWorkDialog({ open, onOpenChange, assetId }: { open: boolean; onOpenChange: (open: boolean) => void; assetId: string }) {
  const link = useLinkWork(assetId);
  const [key] = useState(() => newIdempotencyKey());
  return (
    <LinkDialog
      open={open}
      onOpenChange={onOpenChange}
      kind="work"
      submit={(workTaskId) => link.mutateAsync({ work_task_id: workTaskId, idempotencyKey: key })}
    />
  );
}

function LinkDocumentDialog({ open, onOpenChange, assetId }: { open: boolean; onOpenChange: (open: boolean) => void; assetId: string }) {
  const link = useLinkDocument(assetId);
  const [key] = useState(() => newIdempotencyKey());
  return (
    <LinkDialog
      open={open}
      onOpenChange={onOpenChange}
      kind="document"
      submit={(documentAssetId) => link.mutateAsync({ document_asset_id: documentAssetId, idempotencyKey: key })}
    />
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-10 w-72" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
