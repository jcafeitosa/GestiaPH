import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchApprovals, voteApproval } from "../api/governance.ts";
import { esCO } from "../locales/es-CO.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

type Quorum = keyof typeof esCO.labels.quorum;
type ApprovalStatus = keyof typeof esCO.labels.approvalStatus;
type ApprovalRow = {
  id: string;
  title: string;
  quorum: Quorum;
  votes_cast: number;
  votes_required: number;
  status: ApprovalStatus;
};

function approvalColumns(
  t: typeof esCO.aprobaciones,
  votePending: boolean,
  onVote: (id: string) => void,
): Column<ApprovalRow>[] {
  return [
    { key: "title", header: t.colTitle, render: (r) => r.title },
    {
      key: "quorum",
      header: t.quorumRequired,
      render: (r) => esCO.labels.quorum[r.quorum],
    },
    {
      key: "votes",
      header: t.colVotes,
      render: (r) => `${r.votes_cast}/${r.votes_required}`,
    },
    {
      key: "status",
      header: t.status,
      render: (r) => esCO.labels.approvalStatus[r.status],
    },
    {
      key: "action",
      header: t.colAction,
      render: (r) =>
        r.status === "pending" ? (
          <button type="button" disabled={votePending} onClick={() => onVote(r.id)}>
            {t.vote}
          </button>
        ) : null,
    },
  ];
}

export function ConsejoAprobacionesPage() {
  const t = esCO.aprobaciones;
  const qc = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: ["governance", "approvals"],
    queryFn: fetchApprovals,
  });

  const vote = useMutation({
    mutationFn: (id: string) => voteApproval(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["governance"] });
      void qc.invalidateQueries({ queryKey: ["council"] });
    },
  });

  return (
    <section className="page" aria-labelledby="aprob-title">
      <h1 id="aprob-title">{t.title}</h1>
      <DevSessionPanel />
      {isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {isError && <StateMessage kind="error">{t.error}</StateMessage>}
      {vote.isError && <StateMessage kind="error">{t.voteError}</StateMessage>}
      {data && (
        <DataTable
          caption={t.caption}
          columns={approvalColumns(t, vote.isPending, (id) => vote.mutate(id))}
          rows={data.items}
          rowKey={(row) => row.id}
          emptyText={t.empty}
        />
      )}
    </section>
  );
}
