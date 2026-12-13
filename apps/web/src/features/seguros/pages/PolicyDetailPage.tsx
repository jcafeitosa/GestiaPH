import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, RefreshCw, Siren } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import {
  cancelPolicy,
  linkPolicyAsset,
  openClaim,
  renewPolicy,
  segurosErrorMessage,
  useInvalidateSeguros,
  usePolicies,
  usePolicy,
  type InsurancePolicyDetail,
} from "../api.ts";
import { NewClaimDialog } from "../components/ClaimDialogs.tsx";
import { CancelPolicyDialog, PolicyFormDialog } from "../components/PolicyDialogs.tsx";
import { COMMISSIONS_BLOCKED, POLICY_KINDS_CO, canReadPolicies, canWriteInsurance, policyStateTone } from "../rules.ts";

const t = segurosEs.policyDetail;
const policyKindLabels: Record<string, string> = {
  todo_riesgo: "Todo riesgo",
  responsabilidad_civil: "Responsabilidad civil",
  ascensor: "Ascensor",
  directores_administradores: "Directores y administradores",
  otros: "Otros",
};

export default function PolicyDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { active, isPending: membershipsPending } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canWrite = canWriteInsurance(roles);
  const policy = usePolicy(id);
  const invalidate = useInvalidateSeguros();
  const [renewOpen, setRenewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const policiesForClaim = usePolicies();

  if (membershipsPending) return <Skeleton className="h-64 w-full" />;
  if (active !== null && !canReadPolicies(roles)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={segurosEs.common.forbidden} />
      </div>
    );
  }

  const notFound = policy.error instanceof ApiError && policy.error.status === 404;
  if (notFound) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={t.notFound} />
      </div>
    );
  }
  if (policy.isPending) return <Skeleton className="h-96 w-full" />;
  if (policy.isError || !policy.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={segurosEs.common.loadError} retryLabel={segurosEs.common.retry} onRetry={() => policy.refetch()} />
      </div>
    );
  }

  const p = policy.data;
  const canRenew = canWrite && p.status === "vigente";
  const canCancel = canWrite && p.status === "vigente";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${p.insurerName} · ${p.policyNumber}`}
        description={policyKindLabels[p.policyKind] ?? p.policyKind}
        actions={
          <>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/seguros")}>
              <ArrowLeft aria-hidden />
              {segurosEs.common.back}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate(`/seguros/siniestros?policy=${p.id}`)}>
              <Siren aria-hidden />
              {t.claims}
            </Button>
            {canWrite && p.status !== "cancelada" && p.status !== "renovada" && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => setClaimOpen(true)}>
                {t.newClaim}
              </Button>
            )}
            {canRenew && (
              <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => setRenewOpen(true)}>
                <RefreshCw aria-hidden />
                {t.renew}
              </Button>
            )}
            {canCancel && (
              <Button type="button" variant="destructive" className="min-h-11 sm:min-h-8" onClick={() => setCancelOpen(true)}>
                <Ban aria-hidden />
                {t.cancel}
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-base">
              {segurosEs.policyDetail.fields.state}
              <StatusBadge tone={policyStateTone(p.state)}>{segurosEs.states[p.state]}</StatusBadge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label={t.fields.insurer} value={p.insurerName} />
              <Field label={t.fields.number} value={p.policyNumber} />
              <Field label={t.fields.kind} value={policyKindLabels[p.policyKind] ?? p.policyKind} />
              <Field label={t.fields.period} value={`${formatDateOnly(p.startDate)} – ${formatDateOnly(p.endDate)}`} />
              <Field label={t.fields.premium} value={segurosEs.format.cop(p.premiumMinor)} />
              <Field label={t.fields.deductible} value={segurosEs.format.cop(p.deductibleMinor)} />
              <div className="sm:col-span-2">
                <Field label={t.fields.coverage} value={p.coverageSummary ?? segurosEs.common.none} />
              </div>
              {p.renewedFromPolicyId && (
                <Field
                  label={t.fields.renewedFrom}
                  value={<Link className="underline" to={`/seguros/${p.renewedFromPolicyId}`}>{p.renewedFromPolicyId}</Link>}
                />
              )}
              {p.cancelledOn && <Field label={t.fields.cancelledOn} value={formatDateOnly(p.cancelledOn)} />}
            </dl>
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <AssetsCard policy={p} canWrite={canWrite} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.alerts.title}</CardTitle>
            </CardHeader>
            <CardContent>
              {p.alerts.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t.alerts.empty}</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {p.alerts.map((a) => (
                    <li key={a.thresholdDays}>
                      {t.alerts.threshold(a.thresholdDays)} · {formatDateOnly(a.sentAt.slice(0, 10))}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.commissions.title}</CardTitle>
            </CardHeader>
            <CardContent>
              {COMMISSIONS_BLOCKED && <p className="text-sm text-muted-foreground">{t.commissions.blocked}</p>}
            </CardContent>
          </Card>
        </div>
      </div>

      {canWrite && (
        <PolicyFormDialog
          mode="renew"
          open={renewOpen}
          onOpenChange={setRenewOpen}
          from={p}
          kinds={POLICY_KINDS_CO}
          onSubmit={async (body, approvalId, idempotencyKey) => {
            const { policy: renewed } = await renewPolicy(p.id, { ...body, council_approval_id: approvalId }, idempotencyKey);
            setRenewOpen(false);
            await invalidate();
            navigate(`/seguros/${renewed.id}`);
          }}
        />
      )}
      {canCancel && (
        <CancelPolicyDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          onSubmit={async (approvalId) => {
            await cancelPolicy(p.id, approvalId);
            setCancelOpen(false);
            await invalidate();
          }}
        />
      )}
      {canWrite && (
        <NewClaimDialog
          open={claimOpen}
          onOpenChange={setClaimOpen}
          policies={policiesForClaim.data?.pages.flatMap((page) => page.items) ?? [p]}
          defaultPolicyId={p.id}
          onSubmit={async (body, idempotencyKey) => {
            const { claim } = await openClaim(body, idempotencyKey);
            setClaimOpen(false);
            await invalidate();
            navigate(`/seguros/siniestros/${claim.id}`);
          }}
        />
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}

/** Links M23 asset ids (plain ids until M23 exists). The API checks the link is new (duplicate_record). */
function AssetsCard({ policy, canWrite }: { policy: InsurancePolicyDetail; canWrite: boolean }) {
  const [assetId, setAssetId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const invalidate = useInvalidateSeguros();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = assetId.trim();
    setError(null);
    setSaved(null);
    if (!/^[0-9a-f-]{36}$/i.test(value)) {
      setError(segurosEs.common.requiredField);
      return;
    }
    setBusy(true);
    try {
      await linkPolicyAsset(policy.id, value);
      setSaved(t.assets.linked);
      setAssetId("");
      await invalidate();
    } catch (err) {
      setError(segurosErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.assets.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {policy.assetIds.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.assets.empty}</p>
        ) : (
          <ul className="grid gap-1 font-mono text-xs break-all">
            {policy.assetIds.map((id) => (
              <li key={id}>{id}</li>
            ))}
          </ul>
        )}
        {canWrite && (
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <FormField id="asset-id" label={t.assets.field} hint={t.assets.hint} error={error ?? undefined}>
              {(control) => <Input {...control} maxLength={36} value={assetId} disabled={busy} onChange={(e) => setAssetId(e.target.value)} />}
            </FormField>
            <Button type="submit" disabled={busy} className="min-h-11 sm:min-h-8">
              {t.assets.link}
            </Button>
          </form>
        )}
        {saved && <p role="status" className="text-sm text-muted-foreground">{saved}</p>}
      </CardContent>
    </Card>
  );
}
