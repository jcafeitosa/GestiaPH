import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchApprovals, voteApproval } from "../api/governance.ts";
import { esCO } from "../locales/es-CO.ts";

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
      {isPending && <p role="status">{t.loading}</p>}
      {isError && (
        <p className="error" role="alert">
          {t.error}
        </p>
      )}
      {vote.isError && (
        <p className="error" role="alert">
          {t.voteError}
        </p>
      )}
      {data && (
        <ul className="list-cards">
          {data.items.map((item) => (
            <li key={item.id} className="card">
              <h2>{item.title}</h2>
              <p className="meta">
                {t.quorumRequired}: {esCO.labels.quorum[item.quorum]} · {t.votes}:{" "}
                {item.votes_cast}/{item.votes_required}
              </p>
              <p className="meta">
                {t.status}: {esCO.labels.approvalStatus[item.status]}
              </p>
              {item.status === "pending" && (
                <button
                  type="button"
                  disabled={vote.isPending}
                  onClick={() => vote.mutate(item.id)}
                >
                  {t.vote}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
