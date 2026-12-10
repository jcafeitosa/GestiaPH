import { useState, type FormEvent } from "react";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { Textarea } from "@/ui/textarea.tsx";
import { newIdempotencyKey, segurosErrorMessage, type InsurancePolicy, type PolicyInput } from "../api.ts";
import { minorToPesosInput, parsePesosToMinor, periodProblem } from "../rules.ts";

const t = segurosEs.policyForm;
const c = segurosEs.common;

type Values = {
  insurer: string;
  number: string;
  kind: string;
  coverage: string;
  start: string;
  end: string;
  premium: string;
  deductible: string;
  councilApproval: string;
};

function initialValues(from?: InsurancePolicy): Values {
  return {
    insurer: from?.insurerName ?? "",
    number: from?.policyNumber ?? "",
    kind: from?.policyKind ?? "",
    coverage: from?.coverageSummary ?? "",
    start: from?.endDate ? nextDay(from.endDate) : "",
    end: "",
    premium: from ? minorToPesosInput(from.premiumMinor) : "",
    deductible: from ? minorToPesosInput(from.deductibleMinor) : "",
    councilApproval: "",
  };
}

/** The day after a calendar date (YYYY-MM-DD), computed in UTC so the local zone cannot shift it. */
export function nextDay(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values, mode: "create" | "renew", kinds: readonly string[]): { errors: Errors; body: PolicyInput | null; approval: string } {
  const errors: Errors = {};
  if (!v.insurer.trim()) errors.insurer = c.requiredField;
  if (!v.number.trim()) errors.number = c.requiredField;
  if (!kinds.includes(v.kind)) errors.kind = c.requiredField;
  const premium = parsePesosToMinor(v.premium, { allowZero: true });
  if (premium === null) errors.premium = c.invalidAmount;
  const deductible = parsePesosToMinor(v.deductible, { allowZero: true });
  if (deductible === null) errors.deductible = c.invalidAmount;
  const problem = periodProblem(v.start, v.end);
  if (problem === "invalid_date") errors.start = c.invalidDate;
  if (problem === "end_before_start") errors.end = c.invalidDate;
  if (mode === "renew" && !v.councilApproval.trim()) errors.councilApproval = c.requiredField;
  if (Object.keys(errors).length > 0 || premium === null || deductible === null) return { errors, body: null, approval: v.councilApproval.trim() };
  return {
    errors,
    approval: v.councilApproval.trim(),
    body: {
      insurer_name: v.insurer.trim(),
      policy_number: v.number.trim(),
      policy_kind: v.kind,
      coverage_summary: v.coverage.trim() ? v.coverage.trim() : null,
      start_date: v.start,
      end_date: v.end,
      premium_minor: premium,
      deductible_minor: deductible,
    },
  };
}

/** Create or renew a policy. Renewal needs the council approval id (D-3). Idempotency-Key is fixed per open dialog. */
export function PolicyFormDialog({
  mode,
  open,
  onOpenChange,
  from,
  kinds,
  onSubmit,
}: {
  mode: "create" | "renew";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  from?: InsurancePolicy;
  kinds: readonly string[];
  onSubmit: (body: PolicyInput, approvalId: string, idempotencyKey: string) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? t.createTitle : t.renewTitle}</DialogTitle>
          {mode === "renew" && <DialogDescription>{t.renewDescription}</DialogDescription>}
        </DialogHeader>
        {open && <PolicyForm mode={mode} from={from} kinds={kinds} onCancel={() => onOpenChange(false)} onSubmit={onSubmit} />}
      </DialogContent>
    </Dialog>
  );
}

function PolicyForm({
  mode,
  from,
  kinds,
  onCancel,
  onSubmit,
}: {
  mode: "create" | "renew";
  from?: InsurancePolicy;
  kinds: readonly string[];
  onCancel: () => void;
  onSubmit: (body: PolicyInput, approvalId: string, idempotencyKey: string) => Promise<void>;
}) {
  const [values, setValues] = useState<Values>(() => initialValues(mode === "renew" ? from : undefined));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey] = useState(newIdempotencyKey);

  const set = (key: keyof Values) => (event: { target: { value: string } }) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(values, mode, kinds);
    setErrors(result.errors);
    if (!result.body) return;
    setServerError(null);
    setBusy(true);
    try {
      await onSubmit(result.body, result.approval, idempotencyKey);
    } catch (err) {
      setServerError(segurosErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {serverError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{serverError}</p>}
      <FormField id="pol-insurer" label={t.insurer} error={errors.insurer}>
        {(control) => <Input {...control} value={values.insurer} maxLength={200} disabled={busy} onChange={set("insurer")} />}
      </FormField>
      <FormField id="pol-number" label={t.number} error={errors.number}>
        {(control) => <Input {...control} value={values.number} maxLength={60} disabled={busy} onChange={set("number")} />}
      </FormField>
      <FormField id="pol-kind" label={t.kind} error={errors.kind}>
        {(control) => (
          <select {...control} value={values.kind} disabled={busy} onChange={set("kind")} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="">{c.none}</option>
            {kinds.map((kind) => (
              <option key={kind} value={kind}>
                {kind}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField id="pol-start" label={t.start} error={errors.start}>
        {(control) => <Input {...control} type="date" value={values.start} disabled={busy} onChange={set("start")} />}
      </FormField>
      <FormField id="pol-end" label={t.end} error={errors.end}>
        {(control) => <Input {...control} type="date" value={values.end} disabled={busy} onChange={set("end")} />}
      </FormField>
      <FormField id="pol-premium" label={t.premium} error={errors.premium}>
        {(control) => <Input {...control} inputMode="numeric" value={values.premium} disabled={busy} onChange={set("premium")} />}
      </FormField>
      <FormField id="pol-deductible" label={t.deductible} error={errors.deductible}>
        {(control) => <Input {...control} inputMode="numeric" value={values.deductible} disabled={busy} onChange={set("deductible")} />}
      </FormField>
      <div className="sm:col-span-2">
        <FormField id="pol-coverage" label={t.coverage} hint={t.coverageHint}>
          {(control) => <Textarea {...control} rows={3} maxLength={1000} value={values.coverage} disabled={busy} onChange={set("coverage")} />}
        </FormField>
      </div>
      {mode === "renew" && (
        <div className="sm:col-span-2">
          <FormField id="pol-approval" label={t.councilApproval} hint={t.councilHint} error={errors.councilApproval}>
            {(control) => <Input {...control} maxLength={64} autoComplete="off" value={values.councilApproval} disabled={busy} onChange={set("councilApproval")} />}
          </FormField>
        </div>
      )}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy} className="min-h-11 sm:min-h-8">
          {c.cancel}
        </Button>
        <SubmitButton pending={busy} done={false} pendingLabel={c.saving} doneLabel={t.created} className="min-h-11 sm:min-h-8">
          {mode === "create" ? t.submit : t.submitRenew}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

/** Cancellation needs the council approval id (D-3). The policy's cover stops from today (local date). */
export function CancelPolicyDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (approvalId: string) => Promise<void>;
}) {
  const [approval, setApproval] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const d = segurosEs.policyDetail;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = approval.trim();
    if (!value) {
      setError(c.requiredField);
      return;
    }
    setError(undefined);
    setServerError(null);
    setBusy(true);
    try {
      await onSubmit(value);
    } catch (err) {
      setServerError(segurosErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{d.cancelTitle}</DialogTitle>
          <DialogDescription>{d.cancelDescription}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          {serverError && <p role="alert" className="text-sm text-destructive">{serverError}</p>}
          <FormField id="cancel-approval" label={t.councilApproval} hint={t.councilHint} error={error}>
            {(control) => <Input {...control} maxLength={64} autoComplete="off" value={approval} disabled={busy} onChange={(e) => setApproval(e.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy} className="min-h-11 sm:min-h-8">
              {c.cancel}
            </Button>
            <SubmitButton pending={busy} done={false} pendingLabel={c.saving} doneLabel={d.cancelled} className="min-h-11 sm:min-h-8">
              {d.cancel}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
