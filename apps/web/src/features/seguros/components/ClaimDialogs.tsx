import { useState, type FormEvent } from "react";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { Textarea } from "@/ui/textarea.tsx";
import { newIdempotencyKey, segurosErrorMessage, type ClaimInput, type InsurancePolicy } from "../api.ts";
import { isCalendarDate, parsePesosToMinor, todayBogota } from "../rules.ts";

const t = segurosEs.claimForm;
const c = segurosEs.common;

type Values = { policy: string; occurred: string; description: string; amount: string; incident: string; asset: string; radicado: string };
type Errors = Partial<Record<keyof Values, string>>;

/** Registers a claim. The API decides coverage (RN-4): this form only checks shape and that the date is not in the future. */
export function NewClaimDialog({
  open,
  onOpenChange,
  policies,
  defaultPolicyId,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policies: InsurancePolicy[];
  defaultPolicyId?: string;
  onSubmit: (body: ClaimInput, idempotencyKey: string) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        {open && <ClaimForm policies={policies} defaultPolicyId={defaultPolicyId} onCancel={() => onOpenChange(false)} onSubmit={onSubmit} />}
      </DialogContent>
    </Dialog>
  );
}

function ClaimForm({
  policies,
  defaultPolicyId,
  onCancel,
  onSubmit,
}: {
  policies: InsurancePolicy[];
  defaultPolicyId?: string;
  onCancel: () => void;
  onSubmit: (body: ClaimInput, idempotencyKey: string) => Promise<void>;
}) {
  const [values, setValues] = useState<Values>({
    policy: defaultPolicyId ?? policies[0]?.id ?? "",
    occurred: "",
    description: "",
    amount: "",
    incident: "",
    asset: "",
    radicado: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey] = useState(newIdempotencyKey);
  const set = (key: keyof Values) => (event: { target: { value: string } }) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: Errors = {};
    if (!values.policy) next.policy = c.requiredField;
    if (!isCalendarDate(values.occurred) || values.occurred > todayBogota()) next.occurred = c.invalidDate;
    if (!values.description.trim()) next.description = c.requiredField;
    const amount = parsePesosToMinor(values.amount);
    if (amount === null) next.amount = c.invalidAmount;
    setErrors(next);
    if (Object.keys(next).length > 0 || amount === null) return;
    setServerError(null);
    setBusy(true);
    try {
      await onSubmit(
        {
          policy_id: values.policy,
          occurred_on: values.occurred,
          description: values.description.trim(),
          amount_claimed_minor: amount,
          incident_id: values.incident.trim() || null,
          asset_id: values.asset.trim() || null,
          insurer_claim_number: values.radicado.trim() || null,
        },
        idempotencyKey,
      );
    } catch (err) {
      setServerError(segurosErrorMessage(err));
      setBusy(false);
    }
  }

  if (policies.length === 0) return <p className="text-sm text-muted-foreground">{t.noPolicies}</p>;

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {serverError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{serverError}</p>}
      <div className="sm:col-span-2">
        <FormField id="claim-policy" label={t.policy} error={errors.policy}>
          {(control) => (
            <select {...control} value={values.policy} disabled={busy} onChange={set("policy")} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.insurerName} · {p.policyNumber} · {p.startDate} a {p.endDate}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
      <FormField id="claim-occurred" label={t.occurred} error={errors.occurred}>
        {(control) => <Input {...control} type="date" max={todayBogota()} value={values.occurred} disabled={busy} onChange={set("occurred")} />}
      </FormField>
      <FormField id="claim-amount" label={t.amount} error={errors.amount}>
        {(control) => <Input {...control} inputMode="numeric" value={values.amount} disabled={busy} onChange={set("amount")} />}
      </FormField>
      <div className="sm:col-span-2">
        <FormField id="claim-description" label={t.description_} error={errors.description}>
          {(control) => <Textarea {...control} rows={3} maxLength={2000} value={values.description} disabled={busy} onChange={set("description")} />}
        </FormField>
      </div>
      <FormField id="claim-incident" label={t.incident} hint={t.incidentHint}>
        {(control) => <Input {...control} maxLength={40} value={values.incident} disabled={busy} onChange={set("incident")} />}
      </FormField>
      <FormField id="claim-radicado" label={t.radicado}>
        {(control) => <Input {...control} maxLength={60} value={values.radicado} disabled={busy} onChange={set("radicado")} />}
      </FormField>
      <div className="sm:col-span-2">
        <FormField id="claim-asset" label={t.asset}>
          {(control) => <Input {...control} maxLength={36} value={values.asset} disabled={busy} onChange={set("asset")} />}
        </FormField>
      </div>
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy} className="min-h-11 sm:min-h-8">
          {c.cancel}
        </Button>
        <SubmitButton pending={busy} done={false} pendingLabel={c.saving} doneLabel={t.created} className="min-h-11 sm:min-h-8">
          {t.submit}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
