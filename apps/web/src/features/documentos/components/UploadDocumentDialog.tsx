import { useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { documentosEs } from "@/locales/es-CO/documentos.ts";
import { Button } from "@/ui/button.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog.tsx";
import { Input } from "@/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select.tsx";
import { addVersion, createAsset, HashUnavailableError, newIdempotencyKey, sha256Hex } from "../api.ts";
import {
  DOCUMENT_MIME_TYPES,
  fileProblem,
  normalizeTitle,
  type DocumentCategory,
} from "../rules.ts";

const t = documentosEs.upload;

type UploadDocumentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "version";
  /** Categories the caller may upload to. Required for `create`. */
  categories?: readonly DocumentCategory[];
  /** Asset that receives the new version. Required for `version`. */
  assetId?: string;
  /** Receives the asset id, both after a new asset and after a new version. */
  onDone: (assetId: string) => void;
};

type FieldErrors = Partial<Record<"category" | "title" | "file", string>>;
type Phase = "idle" | "hashing" | "sending";

const ACCEPT = DOCUMENT_MIME_TYPES.join(",");

/**
 * Upload (new asset) or new version. The Idempotency-Key is reused while the content stays the same, so a retry after a
 * network failure does not create a second asset; changing any field starts a new key.
 */
export function UploadDocumentDialog(props: UploadDocumentDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{props.mode === "create" ? t.title : t.versionTitle}</DialogTitle>
          <DialogDescription>{props.mode === "create" ? t.description : t.versionDescription}</DialogDescription>
        </DialogHeader>
        {/* Radix unmounts the content when closed, so each opening starts with a fresh form and key. */}
        <UploadForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function UploadForm({ mode, categories = [], assetId, onDone, onOpenChange }: UploadDocumentDialogProps) {
  const [category, setCategory] = useState<DocumentCategory | "">("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [done, setDone] = useState(false);
  const keyRef = useRef<string>(newIdempotencyKey());
  const fingerprintRef = useRef<string | null>(null);

  const pending = phase !== "idle";
  const noCategories = mode === "create" && categories.length === 0;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (mode === "create" && !category) next.category = t.errors.categoryRequired;
    if (mode === "create" && !normalizeTitle(title)) next.title = t.errors.titleRequired;
    if (!file) {
      next.file = t.errors.fileRequired;
    } else {
      const problem = fileProblem(file);
      if (problem === "empty") next.file = t.errors.fileEmpty;
      if (problem === "too_large") next.file = t.errors.fileTooLarge;
      if (problem === "type") next.file = t.errors.fileType;
    }
    return next;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || done) return;
    const nextErrors = validate();
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length > 0 || !file) return;

    setPhase("hashing");
    let sha256: string;
    try {
      sha256 = await sha256Hex(file);
    } catch (err) {
      setPhase("idle");
      setFormError(err instanceof HashUnavailableError ? t.errors.hashUnavailable : t.errors.hashFailed);
      return;
    }

    setPhase("sending");
    const cleanTitle = normalizeTitle(title) ?? "";
    const fingerprint = `${mode}|${assetId ?? ""}|${category}|${cleanTitle}|${sha256}`;
    if (fingerprintRef.current !== fingerprint) {
      keyRef.current = newIdempotencyKey();
      fingerprintRef.current = fingerprint;
    }
    try {
      let id: string;
      if (mode === "create") {
        const created = await createAsset({ file, sha256, category: category as DocumentCategory, title: cleanTitle, idempotencyKey: keyRef.current });
        id = created.asset.id;
      } else {
        await addVersion({ assetId: assetId ?? "", file, sha256, idempotencyKey: keyRef.current });
        id = assetId ?? "";
      }
      setDone(true);
      onDone(id);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setPhase("idle");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      {mode === "create" && (
        <>
          <FormField id="doc-category" label={t.category} error={errors.category}>
            {(control) => (
              <Select value={category} onValueChange={(value) => setCategory(value as DocumentCategory)} disabled={noCategories || pending}>
                <SelectTrigger {...control} className="w-full">
                  <SelectValue placeholder={t.categoryPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((code) => (
                    <SelectItem key={code} value={code}>
                      {documentosEs.categories[code]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField id="doc-title" label={t.titleLabel} hint={t.titleHint} error={errors.title}>
            {(control) => (
              <Input
                {...control}
                value={title}
                maxLength={200}
                disabled={noCategories || pending}
                onChange={(event) => setTitle(event.target.value)}
              />
            )}
          </FormField>
        </>
      )}
      <FormField id="doc-file" label={t.file} hint={t.fileHint} error={errors.file}>
        {(control) => (
          <Input
            {...control}
            type="file"
            accept={ACCEPT}
            disabled={noCategories || pending}
            className="file:text-sm"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setErrors((prev) => ({ ...prev, file: undefined }));
            }}
          />
        )}
      </FormField>
      {file && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {t.fileSelected(file.name)} · {(file.size / (1024 * 1024)).toFixed(2)} MB
        </p>
      )}
      {noCategories && <p className="text-sm text-muted-foreground">{t.noEditable}</p>}
      {formError && (
        <p role="alert" className="text-sm text-destructive">
          {formError}
        </p>
      )}
      {phase === "hashing" && (
        <p role="status" className="text-sm text-muted-foreground">
          {t.hashing}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" onClick={() => onOpenChange(false)} disabled={pending}>
          {t.cancel}
        </Button>
        <SubmitButton
          className="min-h-11 sm:min-h-8"
          pending={pending}
          done={done}
          disabled={noCategories || pending || done}
          pendingLabel={t.submitPending}
          doneLabel={t.submit}
        >
          {mode === "create" ? t.submit : t.submitVersion}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}
