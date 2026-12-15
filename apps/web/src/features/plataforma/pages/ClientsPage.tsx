import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Button } from "@/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui/dialog";
import { Textarea } from "@/ui/textarea";
import { changeClientStatus, fetchClients, type ClientAccount } from "../api.ts";

const REASON_MIN = 10;
const REASON_MAX = 500;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });
const t = plataformaEs.clients;

const STATUS_OPTIONS = Object.entries(t.statusLabels).map(([value, label]) => ({ value, label }));

type PendingAction = { client: ClientAccount; action: "suspend" | "reactivate" | "begin-closing" | "finish-closing" };

const ACTION_TITLES: Record<PendingAction["action"], string> = {
  suspend: t.confirmSuspendTitle,
  reactivate: t.confirmReactivateTitle,
  "begin-closing": t.confirmBeginClosingTitle,
  "finish-closing": t.confirmFinishClosingTitle,
};

/** Maps known API error codes to es-CO copy; other errors fall back to the shared message. */
function clientErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(plataformaEs.errorCodes, error.code)) {
    return plataformaEs.errorCodes[error.code as keyof typeof plataformaEs.errorCodes];
  }
  return errorMessage(error);
}

/** Only the operator can suspend or reactivate (M59 RN-1). The API enforces it; the page shows the 403 copy. */
export default function ClientsPage() {
  const queryClient = useQueryClient();
  const reasonId = useId();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const list = useQuery({
    queryKey: ["platform", "clients"],
    queryFn: () => fetchClients(""),
  });

  const change = useMutation({
    mutationFn: (input: PendingAction & { reason: string }) =>
      changeClientStatus(input.client.id, input.action, input.reason),
    onSuccess: () => {
      setNotice(t.done);
      setPending(null);
      setReason("");
      setAttempted(false);
      void queryClient.invalidateQueries({ queryKey: ["platform", "clients"] });
    },
  });

  const reasonLength = reason.trim().length;
  const reasonError = attempted && reasonLength < REASON_MIN ? t.reasonTooShort : undefined;
  const actionError = change.error ? clientErrorMessage(change.error) : null;

  function openAction(client: ClientAccount, action: PendingAction["action"]) {
    setNotice(null);
    change.reset();
    setReason("");
    setAttempted(false);
    setPending({ client, action });
  }

  function confirmAction() {
    setAttempted(true);
    if (!pending || reasonLength < REASON_MIN || reasonLength > REASON_MAX) return;
    change.mutate({ ...pending, reason: reason.trim() });
  }

  const columns: DataColumn<ClientAccount>[] = [
    { id: "kind", header: t.kind, cell: (row) => t.kindOptions[row.kind] },
    {
      id: "ref",
      header: t.ref,
      cell: (row) => (row.ref_id ? <code className="font-mono text-xs break-all">{row.ref_id}</code> : "—"),
    },
    {
      id: "status",
      header: t.status,
      cell: (row) => t.statusLabels[row.status],
      sortValue: (row) => row.status,
    },
    { id: "plan", header: t.plan, cell: (row) => row.plan_code },
    { id: "country", header: t.country, cell: (row) => row.country_code },
    { id: "created", header: t.created, cell: (row) => dateFormat.format(new Date(row.created_at)) },
    {
      id: "actions",
      header: "",
      cell: (row) => (
        <span className="flex flex-wrap gap-2">
          {row.status === "active" ? (
            <Button variant="outline" size="sm" onClick={() => openAction(row, "suspend")}>
              {t.suspend}
            </Button>
          ) : row.status === "suspended" ? (
            <Button variant="outline" size="sm" onClick={() => openAction(row, "reactivate")}>
              {t.reactivate}
            </Button>
          ) : null}
          {row.status === "active" || row.status === "suspended" ? (
            <Button variant="outline" size="sm" onClick={() => openAction(row, "begin-closing")}>
              {t.beginClosing}
            </Button>
          ) : null}
          {row.status === "closing" ? (
            <Button variant="outline" size="sm" onClick={() => openAction(row, "finish-closing")}>
              {t.finishClosing}
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  const dialogName = pending ? (pending.client.ref_id || t.kindOptions[pending.client.kind]) : "";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
      <DataTable
        title={t.title}
        description={t.description}
        caption={t.caption}
        columns={columns}
        rows={list.data}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${t.kindOptions[row.kind]} ${row.ref_id}`}
        filter={{
          label: t.filterLabel,
          options: [{ value: "", label: t.filterAll }, ...STATUS_OPTIONS],
          getValue: (row) => row.status,
        }}
        isLoading={list.isPending}
        isError={list.isError}
        onRetry={() => void list.refetch()}
        emptyMessage={t.empty}
        pageSize={20}
      />
      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{pending ? ACTION_TITLES[pending.action] : ""}</DialogTitle>
            <DialogDescription>
              {pending
                ? pending.action === "begin-closing" || pending.action === "finish-closing"
                  ? t.closingDescription(dialogName)
                  : t.confirmDescription(dialogName)
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label htmlFor={reasonId} className="text-sm font-medium">
              {t.reason}
            </label>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={REASON_MAX}
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={`${reasonId}-hint`}
            />
            <p id={`${reasonId}-hint`} className="text-xs text-muted-foreground">
              {reasonError ?? t.reasonHint} · {t.reasonCount(reasonLength)}
            </p>
            {actionError ? (
              <p role="alert" className="text-sm text-destructive">
                {actionError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={change.isPending}>
              {t.cancel}
            </Button>
            <Button
              variant={pending?.action === "suspend" ? "destructive" : "default"}
              onClick={confirmAction}
              disabled={change.isPending}
            >
              {change.isPending ? t.pending : t.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
