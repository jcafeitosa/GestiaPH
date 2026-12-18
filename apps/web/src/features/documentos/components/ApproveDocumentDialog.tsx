import { useState, type FormEvent } from "react";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";

const t = documentosEs.approve;

/**
 * Approval by the council. The M36 approval id is entered here: the API checks that it exists, is approved, and is not
 * already used by another document (RN-7). The UI does not decide quorum.
 */
export function ApproveDocumentDialog({
  open,
  onOpenChange,
  pending,
  done,
  serverError,
  onApprove,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  done: boolean;
  serverError: string | null;
  onApprove: (approvalId: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <ApproveForm pending={pending} done={done} serverError={serverError} onApprove={onApprove} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ApproveForm({
  pending,
  done,
  serverError,
  onApprove,
  onCancel,
}: {
  pending: boolean;
  done: boolean;
  serverError: string | null;
  onApprove: (approvalId: string) => void;
  onCancel: () => void;
}) {
  const [approvalId, setApprovalId] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = approvalId.trim();
    if (value.length < 1 || value.length > 64) {
      setError(t.required);
      return;
    }
    setError(undefined);
    onApprove(value);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <FormField id="approval-id" label={t.field} hint={t.hint} error={error}>
        {(control) => (
          <Input
            {...control}
            value={approvalId}
            maxLength={64}
            autoComplete="off"
            disabled={pending}
            onChange={(event) => setApprovalId(event.target.value)}
          />
        )}
      </FormField>
      {serverError && (
        <p role="alert" className="text-sm text-destructive">
          {serverError}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={onCancel} disabled={pending}>
          {documentosEs.upload.cancel}
        </Button>
        <SubmitButton
          className="min-h-11 sm:min-h-8"
          pending={pending}
          done={done}
          disabled={pending || done}
          pendingLabel={t.submitPending}
          doneLabel={t.submit}
        >
          {t.submit}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
