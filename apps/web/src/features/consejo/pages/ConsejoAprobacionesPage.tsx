import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, errorMessage } from "@/api/client.ts";
import { fetchApprovals, voteApproval } from "@/api/governance.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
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
import { esCO } from "@/locales/es-CO.ts";
import { VoteProgress } from "../components/VoteProgress.tsx";
import { canOfferVote } from "../vote-affordance.ts";

import type { Approval } from "../api.ts";

const t = consejoEs.aprobaciones;

const statusFilter: DataFilter<Approval> = {
  label: t.filterStatus,
  options: Object.entries(t.status).map(([value, label]) => ({ value, label })),
  getValue: (row) => row.status,
};

function ApprovalCard({
  row,
  canVote,
  onVote,
}: {
  row: Approval;
  canVote: boolean;
  onVote: (row: Approval) => void;
}) {
  return (
    <article className="flex h-full flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-medium">{row.title}</h3>
        <StatusBadge tone={statusTone(row.status)}>{t.status[row.status]}</StatusBadge>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-xs">
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t.colQuorum}</dt>
          <dd>{t.quorum[row.quorum]}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t.colModule}</dt>
          <dd>{row.module_ref}</dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="text-muted-foreground">{t.colAmount}</dt>
          <dd>{row.amountMinor === null ? t.noAmount : copFormatter.format(row.amountMinor / 100)}</dd>
        </div>
      </dl>
      <VoteProgress title={row.title} cast={row.votes_cast} required={row.votes_required} />
      {canOfferVote(row.status, canVote) && (
        <Button variant="outline" size="sm" className="mt-auto min-h-11 self-start sm:min-h-8" onClick={() => onVote(row)}>
          {t.vote}
        </Button>
      )}
    </article>
  );
}

const copFormatter = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
function voteErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409 && err.code === "already_voted") return t.alreadyVoted;
    if (err.status === 404) return t.notFound;
  }
  return errorMessage(err);
}

export default function ConsejoAprobacionesPage() {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [selected, setSelected] = useState<Approval | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [view, setView] = useState<"cards" | "table">("cards");

  const approvals = useQuery({
    queryKey: ["governance", copropertyId, "approvals"],
    queryFn: fetchApprovals,
    enabled: copropertyId !== null,
  });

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
      void queryClient.invalidateQueries({ queryKey: ["governance", copropertyId] });
      void queryClient.invalidateQueries({ queryKey: ["council", copropertyId] });
    },
  });

  const canVote = approvals.data?.can_vote === true;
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
        canOfferVote(row.status, canVote) ? (
          <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => setSelected(row)}>
            {t.vote}
          </Button>
        ) : null,
    },
  ];

  const items = approvals.data?.items ?? [];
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
        <StateMessage variant="error" error={approvals.error} />
      ) : (
        <div className="flex flex-col gap-4">
          <div role="group" aria-label={t.viewLabel} className="flex gap-2 self-end">
            <Button
              variant={view === "cards" ? "default" : "outline"}
              size="sm"
              aria-pressed={view === "cards"}
              className="min-h-11 sm:min-h-8"
              onClick={() => setView("cards")}
            >
              {t.viewCards}
            </Button>
            <Button
              variant={view === "table" ? "default" : "outline"}
              size="sm"
              aria-pressed={view === "table"}
              className="min-h-11 sm:min-h-8"
              onClick={() => setView("table")}
            >
              {t.viewTable}
            </Button>
          </div>
          {view === "table" ? (
            <DataTable
              caption={t.caption}
              columns={columns}
              rows={items}
              getRowId={(row) => row.id}
              getSearchText={(row) => row.title}
              filter={statusFilter}
              isLoading={approvals.isPending}
              isError={approvals.isError}
              onRetry={() => void approvals.refetch()}
              emptyMessage={t.empty}
            />
          ) : approvals.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>
          ) : approvals.isError ? (
            <StateMessage
              variant="error"
              error={approvals.error}
              retryLabel={esCO.table.retry}
              onRetry={() => void approvals.refetch()}
            />
          ) : items.length === 0 ? (
            <StateMessage variant="empty" message={t.empty} />
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((row) => (
                <li key={row.id}>
                  <ApprovalCard row={row} canVote={canVote} onVote={setSelected} />
                </li>
              ))}
            </ul>
          )}
        </div>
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
