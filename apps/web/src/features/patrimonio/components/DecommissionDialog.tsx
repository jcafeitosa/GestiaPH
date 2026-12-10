import { useState, type FormEvent } from "react";
import { errorMessage } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { useDecommissionAsset } from "../api.ts";
import { isDecommissionReasonValid, isLinkIdValid } from "../rules.ts";

const t = patrimonioEs.decommission;

/** Baja (D-3): admin only. The council approval is optional and must be an approved M36 approval of this coproperty. */
export function DecommissionDialog({
  open,
  onOpenChange,
  assetId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  assetId: string;
  onDone: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        {open && <DecommissionForm assetId={assetId} onCancel={() => onOpenChange(false)} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  );
}

function DecommissionForm({ assetId, onCancel, onDone }: { assetId: string; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [council, setCouncil] = useState("");
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const mutation = useDecommissionAsset(assetId);
  const reasonError = touched && !isDecommissionReasonValid(reason);
  const councilError = touched && council.trim() !== "" && !isLinkIdValid(council);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setServerError(null);
    if (!isDecommissionReasonValid(reason) || (council.trim() !== "" && !isLinkIdValid(council))) return;
    mutation.mutate(
      { reason: reason.trim(), ...(council.trim() ? { council_approval_id: council.trim() } : {}) },
      {
        onSuccess: () => onDone(),
        onError: (e) => setServerError(errorMessage(e)),
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <Alert>
        <AlertDescription>{t.confirmWarning}</AlertDescription>
      </Alert>
      <FormField id="decommission-reason" label={`${t.reason} (obligatorio)`} hint={t.reasonHint} error={reasonError ? t.reasonHint : undefined}>
        {(control) => (
          <Input {...control} value={reason} onChange={(e) => setReason(e.target.value)} className="min-h-11 sm:min-h-8" />
        )}
      </FormField>
      <FormField id="decommission-council" label={`${t.council} (opcional)`} hint={t.councilHint} error={councilError ? t.councilHint : undefined}>
        {(control) => (
          <Input {...control} value={council} onChange={(e) => setCouncil(e.target.value)} className="min-h-11 sm:min-h-8" />
        )}
      </FormField>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={onCancel}>
          {patrimonioEs.actions.cancel}
        </Button>
        <SubmitButton
          variant="destructive"
          className="min-h-11 sm:min-h-8"
          pending={mutation.isPending}
          done={mutation.isSuccess}
          pendingLabel={patrimonioEs.actions.saving}
          doneLabel={t.done}
        >
          {t.submit}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
