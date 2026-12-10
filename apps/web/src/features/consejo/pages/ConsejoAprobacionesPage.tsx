import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@/api/client.ts";
import { fetchApprovals, voteApproval } from "@/api/governance.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { statusTone, toneClass } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { consejoSections } from "../sections.ts";

import type { Approval } from "../api.ts";

const t = consejoEs.aprobaciones;

const statusFilter: DataFilter<Approval> = {
  label: t.filterStatus,
  options: Object.entries(t.status).map(([value, label]) => ({ value, label })),
  getValue: (row) => row.status,
};

function VoteProgress({ title, cast, required }: { title: string; cast: number; required: number }) {
  const percent = required > 0 ? Math.min(100, Math.round((cast / required) * 100)) : 0;
  return (
    <div className="flex min-w-40 flex-col gap-1">
      <div
        role="progressbar"
        aria-label={t.progressLabel(title)}
        aria-valuemin={0}
        aria-valuemax={required}
        aria-valuenow={cast}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <span className="text-xs text-muted-foreground">{t.votesProgress(cast, required)}</span>
    </div>
  );
}

function voteErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.code === "already_voted") return t.alreadyVoted;
    if (err.status === 404) return t.notFound;
  }
  return errorMessage(err);
}

export default function ConsejoAprobacionesPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Approval | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  const approvals = useQuery({ queryKey: ["governance", "approvals"], queryFn: fetchApprovals });

  const vote = useMutation({
    mutationFn: (approval: Approval) => voteApproval(approval.id),
    onSuccess: (_, approval) => {
      setFeedback({ tone: "success", message: t.voted(approval.title) });
    },
    onError: (err) => {
      setFeedback({ tone: "error", message: voteErrorMessage(err) });
    },
    onSettled: () => {
      setSelected(null);
      void queryClient.invalidateQueries({ queryKey: ["governance"] });
      void queryClient.invalidateQueries({ queryKey: ["council"] });
    },
  });

  const columns: DataColumn<Approval>[] = [
    {
      id: "title",
      header: t.colTitle,
      cell: (row) => <span className="font-medium">{row.title}</span>,
    },
    {
      id: "quorum",
      header: t.colQuorum,
      cell: (row) => t.quorum[row.quorum],
    },
    {
      id: "votes",
      header: t.colVotes,
      cell: (row) => (
        <VoteProgress title={row.title} cast={row.votes_cast} required={row.votes_required} />
      ),
    },
    {
      id: "status",
      header: t.colStatus,
      cell: (row) => <StatusBadge tone={statusTone(row.status)}>{t.status[row.status]}</StatusBadge>,
    },
    {
      id: "action",
      header: t.colAction,
      cell: (row) =>
        row.status === "pending" ? (
          <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setSelected(row)}>
            {t.vote}
          </Button>
        ) : null,
    },
  ];

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <SectionTabs label={consejoEs.sectionsLabel} items={consejoSections} />

      {feedback && (
        feedback.tone === "success" ? (
          <p role="status" className={cn("rounded-lg border px-4 py-3 text-sm", toneClass.success)}>
            {feedback.message}
          </p>
        ) : (
          <Alert variant="destructive">
            <AlertDescription>{feedback.message}</AlertDescription>
          </Alert>
        )
      )}

      {approvals.error instanceof ApiError && approvals.error.status === 403 ? (
        <StateMessage variant="error" message={errorMessage(approvals.error)} />
      ) : (
        <DataTable
          caption={t.caption}
          columns={columns}
          rows={approvals.data?.items ?? []}
          getRowId={(row) => row.id}
          getSearchText={(row) => row.title}
          filter={statusFilter}
          isLoading={approvals.isPending}
          isError={approvals.isError}
          onRetry={() => void approvals.refetch()}
          emptyMessage={t.empty}
        />
      )}

      <ConfirmDialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title={t.confirmTitle}
        description={selected ? t.confirmDescription(selected.title) : ""}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        pending={vote.isPending}
        onConfirm={() => {
          if (selected) vote.mutate(selected);
        }}
      />
    </section>
  );
}
