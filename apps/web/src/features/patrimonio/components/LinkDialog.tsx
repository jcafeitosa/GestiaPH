import { useState, type FormEvent } from "react";
import { errorMessage } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { patrimonioEs } from "@/locales/es-CO/patrimonio.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { isLinkIdValid } from "../rules.ts";

const t = patrimonioEs.detail;

/**
 * Links an existing M11 work order or M16 document by id. The module stores only the id:
 * the document stays in Documentos and the work order stays in Operaciones (M23 RN-8, RN-9).
 */
export function LinkDialog({
  open,
  onOpenChange,
  kind,
  submit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: "work" | "document";
  /** Resolves when the link is saved; rejects with the error to show. */
  submit: (id: string) => Promise<unknown>;
}) {
  const isWork = kind === "work";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isWork ? t.linkWorkTitle : t.linkDocumentTitle}</DialogTitle>
          <DialogDescription>{isWork ? t.linkWorkDescription : t.linkDocumentDescription}</DialogDescription>
        </DialogHeader>
        {open && <LinkForm isWork={isWork} onCancel={() => onOpenChange(false)} submit={submit} />}
      </DialogContent>
    </Dialog>
  );
}

function LinkForm({ isWork, onCancel, submit }: { isWork: boolean; onCancel: () => void; submit: (id: string) => Promise<unknown> }) {
  const [id, setId] = useState("");
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const hint = isWork ? t.workIdHint : t.documentIdHint;
  const invalid = touched && !isLinkIdValid(id);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    setServerError(null);
    if (!isLinkIdValid(id) || pending) return;
    setPending(true);
    submit(id.trim()).then(
      () => {
        setPending(false);
        setDone(true);
        onCancel();
      },
      (err: unknown) => {
        setPending(false);
        setServerError(errorMessage(err));
      },
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <FormField id={isWork ? "link-work-id" : "link-document-id"} label={isWork ? t.workId : t.documentId} hint={hint} error={invalid ? hint : undefined}>
        {(control) => <Input {...control} value={id} onChange={(e) => setId(e.target.value)} className="min-h-11 sm:min-h-8" />}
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
          className="min-h-11 sm:min-h-8"
          pending={pending}
          done={done}
          pendingLabel={patrimonioEs.actions.saving}
          doneLabel={isWork ? patrimonioEs.feedback.linked : patrimonioEs.feedback.documentLinked}
        >
          {isWork ? t.linkWorkSubmit : t.linkDocumentSubmit}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
