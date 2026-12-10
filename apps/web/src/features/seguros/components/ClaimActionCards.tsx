import { useState, type FormEvent } from "react";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import {
  attachClaimDocument,
  changeClaimPayee,
  changeClaimStatus,
  newIdempotencyKey,
  recordClaimPayment,
  segurosErrorMessage,
  useSegurosMutation,
  type InsuranceClaimDetail,
} from "../api.ts";
import {
  CLAIM_DOCUMENT_KINDS,
  PAYEE_KINDS,
  canChangePayee,
  canRecordPayment,
  manualClaimTargets,
  parsePesosToMinor,
  type ClaimDocumentKind,
  type ClaimStatus,
  type PayeeKind,
} from "../rules.ts";

const t = segurosEs.claimDetail;
const c = segurosEs.common;

/** Shared feedback for one card: an error line from the API problem key, or a saved line. */
function Feedback({ error, saved }: { error: string | null; saved: string | null }) {
  if (error) return <StateMessage variant="error" message={error} />;
  if (saved) return <p role="status" className="text-sm text-muted-foreground">{saved}</p>;
  return null;
}

/** Manual status changes (RN-5). Targets come from the rules mirror; the service still decides. */
export function ClaimStatusCard({ claim, onChanged }: { claim: InsuranceClaimDetail; onChanged: () => void }) {
  const targets = manualClaimTargets(claim.insurerStatus);
  const [target, setTarget] = useState<ClaimStatus | "">(targets[0] ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const mutation = useSegurosMutation((next: ClaimStatus) => changeClaimStatus(claim.id, next));

  if (targets.length === 0) return null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!target) return;
    setError(null);
    setSaved(null);
    try {
      await mutation.mutateAsync(target as ClaimStatus);
      setSaved(t.statusSaved);
      onChanged();
    } catch (err) {
      setError(segurosErrorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.statusTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <FormField id="claim-target" label={t.fields.status} hint={t.statusHint}>
            {(control) => (
              <select {...control} value={target} onChange={(e) => setTarget(e.target.value as ClaimStatus)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                {targets.map((s) => (
                  <option key={s} value={s}>
                    {segurosEs.claimActions[s as keyof typeof segurosEs.claimActions] ?? segurosEs.claimStatuses[s]}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <SubmitButton pending={mutation.isPending} done={false} pendingLabel={c.saving} doneLabel={t.statusSaved} className="min-h-11 sm:min-h-8">
            {c.save}
          </SubmitButton>
        </form>
        <div className="pt-3">
          <Feedback error={error} saved={saved} />
        </div>
      </CardContent>
    </Card>
  );
}

/** Payee: kind and neutral reference, locked once a payment exists (RN-8). */
export function ClaimPayeeCard({ claim, onChanged }: { claim: InsuranceClaimDetail; onChanged: () => void }) {
  const editable = canChangePayee(claim.amountPaidMinor);
  const [kind, setKind] = useState<PayeeKind>(claim.payeeKind ?? "copropiedad");
  const [ref, setRef] = useState(claim.payeeRef ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const mutation = useSegurosMutation((args: { kind: PayeeKind; ref: string | null }) => changeClaimPayee(claim.id, args.kind, args.ref));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(null);
    try {
      await mutation.mutateAsync({ kind, ref: ref.trim() || null });
      setSaved(t.payee.saved);
      onChanged();
    } catch (err) {
      setError(segurosErrorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.payee.title}</CardTitle>
      </CardHeader>
      <CardContent>
        {!editable && <p className="pb-3 text-sm text-muted-foreground">{t.payee.locked}</p>}
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 sm:items-end">
          <FormField id="payee-kind" label={t.payee.kind}>
            {(control) => (
              <select {...control} value={kind} disabled={!editable} onChange={(e) => setKind(e.target.value as PayeeKind)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                {PAYEE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {segurosEs.payeeKinds[k]}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <FormField id="payee-ref" label={t.payee.ref} hint={t.payee.refHint}>
            {(control) => <Input {...control} maxLength={64} value={ref} disabled={!editable} onChange={(e) => setRef(e.target.value)} />}
          </FormField>
          <div className="sm:col-span-2">
            <SubmitButton pending={mutation.isPending} done={false} pendingLabel={c.saving} doneLabel={t.payee.saved} disabled={!editable} className="min-h-11 sm:min-h-8">
              {t.payee.submit}
            </SubmitButton>
          </div>
        </form>
        <div className="pt-3">
          <Feedback error={error} saved={saved} />
        </div>
      </CardContent>
    </Card>
  );
}

/** A payment adds to the ledger (RN-8). The key is fixed per card mount so a retried send is not counted twice. */
export function ClaimPaymentCard({ claim, onChanged }: { claim: InsuranceClaimDetail; onChanged: () => void }) {
  const open = canRecordPayment(claim.insurerStatus);
  const [amount, setAmount] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const mutation = useSegurosMutation((value: number) => recordClaimPayment(claim.id, value, idempotencyKey));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(null);
    const value = parsePesosToMinor(amount);
    if (value === null) {
      setError(c.invalidAmount);
      return;
    }
    try {
      await mutation.mutateAsync(value);
      setSaved(t.payment.saved);
      setAmount("");
      setIdempotencyKey(newIdempotencyKey());
      onChanged();
    } catch (err) {
      setError(segurosErrorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.payment.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-2 text-sm">
          {claim.payments.length === 0 && <li className="text-muted-foreground">{t.payment.empty}</li>}
          {claim.payments.map((p) => (
            <li key={p.id} className="flex justify-between gap-3 tabular-nums">
              <span>{segurosEs.format.cop(p.amountMinor)}</span>
              <span className="text-muted-foreground">
                {t.payment.cumulative}: {segurosEs.format.cop(p.cumulativeMinor)}
              </span>
            </li>
          ))}
        </ul>
        {open && (
          <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <FormField id="payment-amount" label={t.payment.amount}>
              {(control) => <Input {...control} inputMode="numeric" value={amount} disabled={mutation.isPending} onChange={(e) => setAmount(e.target.value)} />}
            </FormField>
            <SubmitButton pending={mutation.isPending} done={false} pendingLabel={c.saving} doneLabel={t.payment.saved} className="min-h-11 sm:min-h-8">
              {t.payment.submit}
            </SubmitButton>
          </form>
        )}
        <Feedback error={error} saved={saved} />
      </CardContent>
    </Card>
  );
}

/** Links an M16 document (same coproperty) to the claim with its role. */
export function ClaimDocumentCard({ claim, onChanged }: { claim: InsuranceClaimDetail; onChanged: () => void }) {
  const [documentId, setDocumentId] = useState("");
  const [kind, setKind] = useState<ClaimDocumentKind>("reclamacion");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const mutation = useSegurosMutation((args: { documentId: string; kind: ClaimDocumentKind }) => attachClaimDocument(claim.id, args.documentId, args.kind));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(null);
    if (!documentId.trim()) {
      setError(c.requiredField);
      return;
    }
    try {
      await mutation.mutateAsync({ documentId: documentId.trim(), kind });
      setSaved(t.documents.saved);
      setDocumentId("");
      onChanged();
    } catch (err) {
      setError(segurosErrorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t.documents.title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ul className="grid gap-1 text-sm">
          {claim.documents.length === 0 && <li className="text-muted-foreground">{t.documents.empty}</li>}
          {claim.documents.map((d) => (
            <li key={d.id} className="flex justify-between gap-3">
              <span className="font-mono text-xs break-all">{d.documentAssetId}</span>
              <span className="text-muted-foreground">{segurosEs.documentKinds[d.kind]}</span>
            </li>
          ))}
        </ul>
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <FormField id="doc-asset" label={t.documents.field} hint={t.documents.hint}>
            {(control) => <Input {...control} maxLength={36} value={documentId} onChange={(e) => setDocumentId(e.target.value)} />}
          </FormField>
          <FormField id="doc-kind" label={t.documents.kind}>
            {(control) => (
              <select {...control} value={kind} onChange={(e) => setKind(e.target.value as ClaimDocumentKind)} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
                {CLAIM_DOCUMENT_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {segurosEs.documentKinds[k]}
                  </option>
                ))}
              </select>
            )}
          </FormField>
          <SubmitButton pending={mutation.isPending} done={false} pendingLabel={c.saving} doneLabel={t.documents.saved} className="min-h-11 sm:min-h-8">
            {t.documents.submit}
          </SubmitButton>
        </form>
        <Feedback error={error} saved={saved} />
      </CardContent>
    </Card>
  );
}
