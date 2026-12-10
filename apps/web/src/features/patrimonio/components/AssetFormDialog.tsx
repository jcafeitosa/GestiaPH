import { useState, type FormEvent } from "react";
import { errorMessage } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select.tsx";
import { useCreateAsset, useUpdateAsset, newIdempotencyKey, type Asset, type AssetWriteBody } from "../api.ts";
import {
  ASSET_CATEGORIES,
  hasErrors,
  minorToPesosInput,
  pesosToMinor,
  validateDraft,
  type AssetCategory,
  type AssetDraft,
  type DraftErrors,
} from "../rules.ts";

const t = patrimonioEs.form;

function draftFrom(asset: Asset | null): AssetDraft {
  return {
    asset_code: asset?.assetCode ?? "",
    name: asset?.name ?? "",
    category: asset?.category ?? "",
    location_zone: asset?.locationZone ?? "",
    install_date: asset?.installDate ?? "",
    warranty_until: asset?.warrantyUntil ?? "",
    acquisition_value_minor: asset?.value?.acquisitionValueMinor != null ? minorToPesosInput(asset.value.acquisitionValueMinor) : "",
    useful_life_months: asset?.value?.usefulLifeMonths?.toString() ?? "",
    value_ref_minor: asset?.value?.valueRefMinor != null ? minorToPesosInput(asset.value.valueRefMinor) : "",
    responsible_staff_id: asset?.responsibleStaffId ?? "",
    vendor_id: asset?.vendorId ?? "",
  };
}

const ERROR_TEXT: Record<NonNullable<DraftErrors[keyof AssetDraft]>, string> = {
  code: t.errors.code,
  name: t.errors.name,
  zone: t.errors.zone,
  category: t.errors.category,
  date: t.errors.date,
  warranty: t.errors.warranty,
  minor: t.errors.minor,
  life: t.errors.life,
  uuid: t.errors.uuid,
};

/** Builds the request body. Create sends every filled field; edit sends only the fields that changed, null clears one. */
function bodyFor(draft: AssetDraft, asset: Asset | null): AssetWriteBody {
  const num = (raw: string) => (raw.trim() === "" ? null : Number(raw));
  // The form takes pesos; the API takes `*_minor` (centavos, COP x 100). Validation has already rejected invalid input.
  const minor = (raw: string) => (raw.trim() === "" ? null : pesosToMinor(raw));
  const text = (raw: string) => (raw.trim() === "" ? null : raw.trim());
  const next: AssetWriteBody = {
    name: draft.name.trim(),
    category: draft.category as AssetCategory,
    location_zone: draft.location_zone.trim(),
    install_date: text(draft.install_date),
    warranty_until: text(draft.warranty_until),
    acquisition_value_minor: minor(draft.acquisition_value_minor),
    useful_life_months: num(draft.useful_life_months),
    value_ref_minor: minor(draft.value_ref_minor),
    responsible_staff_id: text(draft.responsible_staff_id),
    vendor_id: text(draft.vendor_id),
  };
  if (!asset) {
    return { ...next, asset_code: draft.asset_code.trim().toUpperCase() };
  }
  const current = draftFrom(asset);
  const changed: AssetWriteBody = {};
  const keys = Object.keys(next) as (keyof AssetWriteBody)[];
  for (const key of keys) {
    const draftKey = key as keyof AssetDraft;
    const before = draftKey in current ? current[draftKey] : undefined;
    const after = draft[draftKey];
    if (before !== after) Object.assign(changed, { [key]: (next as Record<string, unknown>)[key] });
  }
  return changed;
}

export function AssetFormDialog({
  open,
  onOpenChange,
  asset,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null creates an asset; a record edits its ficha (admin only). */
  asset: Asset | null;
  onDone: (assetId: string) => void;
}) {
  const isCreate = asset === null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isCreate ? t.createTitle : t.editTitle}</DialogTitle>
          <DialogDescription>{isCreate ? t.createDescription : t.editDescription}</DialogDescription>
        </DialogHeader>
        {open && <AssetForm key={asset?.id ?? "new"} asset={asset} onCancel={() => onOpenChange(false)} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  );
}

function AssetForm({ asset, onCancel, onDone }: { asset: Asset | null; onCancel: () => void; onDone: (assetId: string) => void }) {
  const isCreate = asset === null;
  const [draft, setDraft] = useState<AssetDraft>(() => draftFrom(asset));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const create = useCreateAsset();
  const update = useUpdateAsset(asset?.id ?? "");
  const mutation = isCreate ? create : update;

  const set = (key: keyof AssetDraft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError(null);
    const nextErrors = validateDraft(draft, { requireCode: isCreate });
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    const body = bodyFor(draft, asset);
    if (!isCreate && Object.keys(body).length === 0) {
      onCancel();
      return;
    }
    const onSuccess = (id: string) => onDone(id);
    if (isCreate) {
      create.mutate({ body, idempotencyKey }, { onSuccess: (r) => onSuccess(r.asset.id), onError: (e) => setServerError(errorMessage(e)) });
    } else {
      update.mutate(body, { onSuccess: (r) => onSuccess(r.asset.id), onError: (e) => setServerError(errorMessage(e)) });
    }
  };

  const field = (key: keyof AssetDraft, label: string, opts: { hint?: string; optional?: boolean; type?: string; inputMode?: "numeric" | "decimal" } = {}) => (
    <FormField
      id={`asset-${key}`}
      label={`${label} (${opts.optional ? t.optional : t.required})`}
      hint={opts.hint}
      error={errors[key] ? ERROR_TEXT[errors[key]] : undefined}
    >
      {(control) => (
        <Input
          {...control}
          type={opts.type ?? "text"}
          inputMode={opts.inputMode}
          value={draft[key]}
          disabled={!isCreate && key === "asset_code"}
          onChange={(e) => set(key)(e.target.value)}
          className="min-h-11 sm:min-h-8"
        />
      )}
    </FormField>
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      {field("asset_code", t.code, { hint: t.codeHint })}
      {field("name", t.name)}
      <FormField id="asset-category" label={`${t.category} (${t.required})`} error={errors.category ? ERROR_TEXT.category : undefined}>
        {(control) => (
          <NativeSelect {...control} value={draft.category} onChange={(e) => set("category")(e.target.value)} className="min-h-11 w-full sm:min-h-8">
            <NativeSelectOption value="">--</NativeSelectOption>
            {ASSET_CATEGORIES.map((c) => (
              <NativeSelectOption key={c} value={c}>
                {patrimonioEs.categories[c]}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
      </FormField>
      {field("location_zone", t.zone, { hint: t.zoneHint })}
      {field("install_date", t.installDate, { type: "date", optional: true })}
      {field("warranty_until", t.warrantyUntil, { type: "date", optional: true })}
      {field("acquisition_value_minor", t.acquisitionValue, { optional: true, inputMode: "decimal" })}
      {field("useful_life_months", t.usefulLife, { optional: true, inputMode: "numeric" })}
      {field("value_ref_minor", t.valueRef, { optional: true, inputMode: "decimal" })}
      {field("responsible_staff_id", t.responsible, { optional: true })}
      {field("vendor_id", t.vendor, { optional: true })}

      {serverError && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {serverError}
        </p>
      )}
      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={onCancel}>
          {patrimonioEs.actions.cancel}
        </Button>
        <SubmitButton
          className="min-h-11 sm:min-h-8"
          pending={mutation.isPending}
          done={mutation.isSuccess}
          pendingLabel={patrimonioEs.actions.saving}
          doneLabel={isCreate ? patrimonioEs.actions.created : patrimonioEs.actions.saved}
        >
          {isCreate ? patrimonioEs.actions.submitCreate : patrimonioEs.actions.save}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
