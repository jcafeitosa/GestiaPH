import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { useClaim, useInvalidateSeguros, type InsuranceClaimDetail } from "../api.ts";
import { ClaimDocumentCard, ClaimPayeeCard, ClaimPaymentCard, ClaimStatusCard } from "../components/ClaimActionCards.tsx";
import { canReadClaims, canWriteInsurance, claimStatusTone } from "../rules.ts";

const t = segurosEs.claimDetail;

export default function SiniestroDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { active, isPending: membershipsPending } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canWrite = canWriteInsurance(roles);
  const claim = useClaim(id);
  const invalidate = useInvalidateSeguros();
  const refresh = () => {
    void invalidate();
  };

  if (membershipsPending) return <Skeleton className="h-64 w-full" />;
  if (active !== null && !canReadClaims(roles)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={segurosEs.common.forbidden} />
      </div>
    );
  }
  if (claim.error instanceof ApiError && claim.error.status === 404) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={t.notFound} />
      </div>
    );
  }
  if (claim.isPending) return <Skeleton className="h-96 w-full" />;
  if (claim.isError || !claim.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} />
        <StateMessage variant="error" message={segurosEs.common.loadError} retryLabel={segurosEs.common.retry} onRetry={() => claim.refetch()} />
      </div>
    );
  }

  const c = claim.data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${t.title} · ${formatDateOnly(c.occurredOn)}`}
        description={c.description}
        actions={
          <>
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => navigate("/seguros/siniestros")}>
              <ArrowLeft aria-hidden />
              {segurosEs.common.back}
            </Button>
            <Link to={`/seguros/${c.policyId}`} className="inline-flex min-h-11 items-center text-sm underline sm:min-h-8">
              {t.fields.policy}
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-base">
              {t.fields.status}
              <StatusBadge tone={claimStatusTone(c.insurerStatus)}>{segurosEs.claimStatuses[c.insurerStatus]}</StatusBadge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label={t.fields.claimed} value={segurosEs.format.cop(c.amountClaimedMinor)} />
              <Field label={t.fields.paid} value={c.amountPaidMinor === null ? segurosEs.common.none : segurosEs.format.cop(c.amountPaidMinor)} />
              <Field label={t.fields.radicado} value={c.insurerClaimNumber ?? segurosEs.common.notAvailable} />
              <Field label={t.fields.payee} value={c.payeeKind ? `${segurosEs.payeeKinds[c.payeeKind]}${c.payeeRef ? ` · ${c.payeeRef}` : ""}` : segurosEs.common.notAvailable} />
              <Field label={t.fields.incident} value={c.incidentId ?? segurosEs.common.none} />
              <Field label={t.fields.asset} value={c.assetId ?? segurosEs.common.none} />
            </dl>
          </CardContent>
        </Card>

        {canWrite ? (
          <div className="grid content-start gap-6">
            <ClaimStatusCard claim={c} onChanged={refresh} />
            <ClaimPaymentCard claim={c} onChanged={refresh} />
            <ClaimPayeeCard claim={c} onChanged={refresh} />
            <ClaimDocumentCard claim={c} onChanged={refresh} />
          </div>
        ) : (
          <ReadOnlyLedger claim={c} />
        )}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words">{value}</dd>
    </div>
  );
}

/** Council and fiscal roles read payments and documents without the forms. */
function ReadOnlyLedger({ claim }: { claim: InsuranceClaimDetail }) {
  return (
    <div className="grid content-start gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.payment.ledger}</CardTitle>
        </CardHeader>
        <CardContent>
          {claim.payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.payment.empty}</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {claim.payments.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 tabular-nums">
                  <span>{segurosEs.format.cop(p.amountMinor)}</span>
                  <span className="text-muted-foreground">
                    {t.payment.cumulative}: {segurosEs.format.cop(p.cumulativeMinor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.documents.title}</CardTitle>
        </CardHeader>
        <CardContent>
          {claim.documents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.documents.empty}</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {claim.documents.map((d) => (
                <li key={d.id} className="flex justify-between gap-3">
                  <span className="font-mono text-xs break-all">{d.documentAssetId}</span>
                  <span className="text-muted-foreground">{segurosEs.documentKinds[d.kind]}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
