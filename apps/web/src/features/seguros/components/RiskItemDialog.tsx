import { useState, type FormEvent } from "react";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { Textarea } from "@/ui/textarea.tsx";
import { segurosErrorMessage, type InsuranceRiskItem, type RiskInput } from "../api.ts";
import { isCalendarDate } from "../rules.ts";

const t = segurosEs.risk;
const f = t.form;
const c = segurosEs.common;

type Values = {
  area: string;
  risk: string;
  probability: string;
  impact: string;
  mitigation: string;
  review: string;
  owner: string;
};

function scaleValue(raw: string): number | null {
  if (!/^[1-5]$/.test(raw)) return null;
  return Number(raw);
}

function fromItem(item?: InsuranceRiskItem): Values {
  return {
    area: item?.area ?? "",
    risk: item?.riskDescription ?? "",
    probability: item ? String(item.probability) : "3",
    impact: item ? String(item.impact) : "3",
    mitigation: item?.mitigationPlan ?? "",
    review: item?.reviewDueOn ?? "",
    owner: item?.ownerUserId ?? "",
  };
}

/** Create or edit a risk item. The score p x i is stored by the API; the dialog shows the same product for reference. */
export function RiskItemDialog({
  open,
  onOpenChange,
  item,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: InsuranceRiskItem;
  onSubmit: (body: RiskInput) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? t.editTitle : t.newTitle}</DialogTitle>
        </DialogHeader>
        {open && <RiskForm item={item} onCancel={() => onOpenChange(false)} onSubmit={onSubmit} />}
      </DialogContent>
    </Dialog>
  );
}

function RiskForm({ item, onCancel, onSubmit }: { item?: InsuranceRiskItem; onCancel: () => void; onSubmit: (body: RiskInput) => Promise<void> }) {
  const [values, setValues] = useState<Values>(() => fromItem(item));
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof Values) => (event: { target: { value: string } }) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next: typeof errors = {};
    if (!values.area.trim()) next.area = c.requiredField;
    if (!values.risk.trim()) next.risk = c.requiredField;
    if (!values.mitigation.trim()) next.mitigation = c.requiredField;
    if (!values.owner.trim()) next.owner = c.requiredField;
    if (!isCalendarDate(values.review)) next.review = c.invalidDate;
    const probability = scaleValue(values.probability);
    const impact = scaleValue(values.impact);
    if (probability === null || impact === null) next.probability = t.scaleError;
    setErrors(next);
    if (Object.keys(next).length > 0 || probability === null || impact === null) return;
    setServerError(null);
    setBusy(true);
    try {
      await onSubmit({
        area: values.area.trim(),
        risk_description: values.risk.trim(),
        probability,
        impact,
        mitigation_plan: values.mitigation.trim(),
        review_due_on: values.review,
        owner_user_id: values.owner.trim(),
      });
    } catch (err) {
      setServerError(segurosErrorMessage(err));
      setBusy(false);
    }
  }

  const probability = scaleValue(values.probability);
  const impact = scaleValue(values.impact);

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      {serverError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{serverError}</p>}
      <FormField id="risk-area" label={f.area} error={errors.area}>
        {(control) => <Input {...control} maxLength={60} value={values.area} disabled={busy} onChange={set("area")} />}
      </FormField>
      <FormField id="risk-review" label={f.review} error={errors.review}>
        {(control) => <Input {...control} type="date" value={values.review} disabled={busy} onChange={set("review")} />}
      </FormField>
      <div className="sm:col-span-2">
        <FormField id="risk-description" label={f.risk} error={errors.risk}>
          {(control) => <Textarea {...control} rows={2} maxLength={500} value={values.risk} disabled={busy} onChange={set("risk")} />}
        </FormField>
      </div>
      <FormField id="risk-prob" label={f.probability} error={errors.probability}>
        {(control) => (
          <select {...control} value={values.probability} disabled={busy} onChange={set("probability")} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField id="risk-impact" label={f.impact}>
        {(control) => (
          <select {...control} value={values.impact} disabled={busy} onChange={set("impact")} className="h-9 rounded-md border border-input bg-transparent px-3 text-sm">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <div className="sm:col-span-2 text-sm text-muted-foreground">
        {probability !== null && impact !== null ? `${t.table.score}: ${probability * impact}` : null}
      </div>
      <div className="sm:col-span-2">
        <FormField id="risk-mitigation" label={f.mitigation} error={errors.mitigation}>
          {(control) => <Textarea {...control} rows={2} maxLength={1000} value={values.mitigation} disabled={busy} onChange={set("mitigation")} />}
        </FormField>
      </div>
      <FormField id="risk-owner" label={f.owner} error={errors.owner}>
        {(control) => <Input {...control} maxLength={64} value={values.owner} disabled={busy} onChange={set("owner")} />}
      </FormField>
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy} className="min-h-11 sm:min-h-8">
          {c.cancel}
        </Button>
        <SubmitButton pending={busy} done={false} pendingLabel={c.saving} doneLabel={f.saved} className="min-h-11 sm:min-h-8">
          {f.submit}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
