import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ApiError, errorMessage } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { antifraudeEs as t } from "@/locales/es-CO/antifraude.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import {
  antifraudeKeys,
  fetchFraudHolds,
  fraudCapabilities,
  rejectFraudHold,
  releaseFraudHold,
  type FraudHold,
} from "../api.ts";
import {
  canRejectHold,
  canReleaseHold,
  filterFraudHolds,
  formatCop,
  holdingRules,
  type HoldFilter,
} from "../logic.ts";

function HoldCard({ hold, caps }: { hold: FraudHold; caps: ReturnType<typeof fraudCapabilities> }) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const decide = useMutation({
    mutationFn: async (action: "release" | "reject") => {
      if (action === "release") await releaseFraudHold(hold);
      else await rejectFraudHold(hold.id, reason.trim());
    },
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: antifraudeKeys.holds(copropertyId) });
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const amount = formatCop(hold.assessment.amount_minor);
  const rules = holdingRules(hold);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {t.act[hold.assessment.act_type]} · {t.status[hold.status]}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p>
          {t.subject[hold.assessment.subject_type]} · {t.amount}: {amount ?? t.noAmount}
        </p>
        <p>
          {t.createdAt}: {formatDateTime(hold.created_at)}
          {hold.decided_at ? ` · ${t.decidedAt}: ${formatDateTime(hold.decided_at)}` : ""}
        </p>
        <p>{hold.assessment.rule_outcome === "hold" ? t.ruleOutcomeHold : t.ruleOutcomeAllow}</p>
        {rules.length > 0 ? (
          <div>
            <p className="font-medium">{t.rulesTitle}</p>
            <ul className="list-disc pl-5">
              {rules.map((rule) => (
                <li key={rule.code}>
                  {rule.code}: {rule.summary}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p>
          {t.aiTitle}: {t.aiStatus[hold.assessment.ai.status]}
          {hold.assessment.ai.severity
            ? ` · ${t.severityLabel}: ${t.aiSeverity[hold.assessment.ai.severity]}`
            : ""}
        </p>
        {hold.assessment.ai.reasons.length > 0 ? (
          <ul className="list-disc pl-5">
            {hold.assessment.ai.reasons.map((r) => (
              <li key={r.code}>{r.summary}</li>
            ))}
          </ul>
        ) : null}
        {hold.decision_reason ? (
          <p>
            {t.reason}: {hold.decision_reason}
          </p>
        ) : null}
        {hold.status === "open" ? (
          hold.council_approval_id ? (
            <p>
              {t.councilApproval}: {hold.council_approval_id} ·{" "}
              <Link className="underline" to="/consejo/aprobaciones">
                {t.councilVoteLink}
              </Link>
            </p>
          ) : (
            <p className="text-muted-foreground">{t.councilPending}</p>
          )
        ) : null}
        {error ? <StateMessage variant="error" message={error} /> : null}
        <div className="flex flex-wrap items-end gap-2">
          {caps.canRelease && canReleaseHold(hold) ? (
            <Button disabled={decide.isPending} onClick={() => decide.mutate("release")}>
              {decide.isPending ? t.releasing : t.release}
            </Button>
          ) : null}
          {caps.canReject && canRejectHold(hold) ? (
            <>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`reject-${hold.id}`}>{t.rejectReasonLabel}</Label>
                <Input
                  id={`reject-${hold.id}`}
                  value={reason}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
              <Button
                variant="outline"
                disabled={decide.isPending || reason.trim() === ""}
                onClick={() => decide.mutate("reject")}
              >
                {decide.isPending ? t.rejecting : t.reject}
              </Button>
            </>
          ) : null}
        </div>
        {caps.canRelease && hold.status === "open" ? (
          <p className="text-muted-foreground">{t.releaseHint}</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

const FILTERS: { id: HoldFilter; label: string }[] = [
  { id: "all", label: t.filterAll },
  { id: "open", label: t.status.open },
  { id: "released", label: t.status.released },
  { id: "rejected", label: t.status.rejected },
];

export default function RetencionesPage() {
  const copropertyId = useActiveCopropertyId();
  const membership = useActiveMembership();
  const caps = fraudCapabilities(membership.active?.roles ?? []);
  const [filter, setFilter] = useState<HoldFilter>("all");
  const holds = useQuery({
    queryKey: antifraudeKeys.holds(copropertyId),
    queryFn: fetchFraudHolds,
    enabled: copropertyId !== null && caps.canRead,
  });
  const forbidden = holds.error instanceof ApiError && holds.error.status === 403;
  const visible = holds.data ? filterFraudHolds(holds.data, filter) : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {!caps.canRead || forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : holds.isError ? (
        <StateMessage variant="error" message={errorMessage(holds.error)} />
      ) : holds.isPending ? (
        <p className="text-sm">…</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Button
                key={f.id}
                variant={filter === f.id ? "default" : "outline"}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </Button>
            ))}
          </div>
          {visible.length > 0 ? (
            visible.map((hold) => <HoldCard key={hold.id} hold={hold} caps={caps} />)
          ) : (
            <p className="text-sm text-muted-foreground">{t.empty}</p>
          )}
        </>
      )}
    </div>
  );
}
