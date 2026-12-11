import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { cn } from "@/lib/utils.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Input } from "@/ui/input.tsx";
import { formatCopMinor, parseCopInput } from "../format.ts";
import { proveedorStrings } from "../strings.ts";
import { createIdempotencyKey, submitVendorBid, type VendorBidReceipt } from "../vendor-client.ts";

const t = proveedorStrings.bid;
const common = proveedorStrings.common;
const MAX_DOCUMENT_REF = 64;

type FormProblem =
  | { kind: "token"; message: string }
  | { kind: "closed"; message: string }
  | { kind: "error"; message: string };

/** 404 and 409 both mean "this token cannot be used". Same generic text, no distinction. */
function submitProblem(err: unknown): FormProblem {
  if (err instanceof ApiError) {
    if (err.status === 404 || err.status === 409) return { kind: "token", message: proveedorStrings.tokenInvalid };
    if (err.status === 410) return { kind: "closed", message: proveedorStrings.invitation.closed };
    if (err.status === 422) return { kind: "error", message: t.invalidData };
    if (err.status >= 500) return { kind: "error", message: common.serverError };
  }
  if (err instanceof TypeError) return { kind: "error", message: common.networkError };
  return { kind: "error", message: common.serverError };
}

export function BidSubmitForm({
  token,
  onSubmitted,
}: {
  token: string;
  onSubmitted: (receipt: VendorBidReceipt) => void;
}) {
  const [amount, setAmount] = useState("");
  const [documentRef, setDocumentRef] = useState("");
  const [terms, setTerms] = useState(false);
  const [amountError, setAmountError] = useState<string | undefined>();
  const [refError, setRefError] = useState<string | undefined>();
  const [termsError, setTermsError] = useState<string | undefined>();
  // One key per logical submission: a retry after a network failure reuses it, so the bid is never duplicated.
  const [idempotencyKey] = useState(createIdempotencyKey);

  const mutation = useMutation({
    mutationFn: (input: { amount_minor: number; document_ref: string }) =>
      submitVendorBid(token, input, idempotencyKey),
    onSuccess: (receipt) => onSubmitted(receipt),
  });

  const problem = mutation.isError ? submitProblem(mutation.error) : null;
  const locked = problem?.kind === "token" || problem?.kind === "closed";
  const parsedAmount = parseCopInput(amount);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedRef = documentRef.trim();
    const nextAmountError = parsedAmount ? undefined : t.amountInvalid;
    const nextRefError = !trimmedRef
      ? common.required
      : trimmedRef.length > MAX_DOCUMENT_REF
        ? t.documentRefTooLong
        : undefined;
    const nextTermsError = terms ? undefined : t.termsRequired;
    setAmountError(nextAmountError);
    setRefError(nextRefError);
    setTermsError(nextTermsError);
    if (nextAmountError || nextRefError || nextTermsError || !parsedAmount) return;
    mutation.mutate({ amount_minor: parsedAmount, document_ref: trimmedRef });
  };

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate aria-labelledby="bid-form-title">
      <div className="space-y-1">
        <h2 id="bid-form-title" className="text-lg font-semibold tracking-tight">
          {t.title}
        </h2>
        <p className="text-sm text-muted-foreground">{t.description}</p>
      </div>

      <fieldset disabled={mutation.isPending || locked} className="flex flex-col gap-6">
        <FormField
          id="bid-amount"
          label={t.amount}
          hint={t.amountHint}
          error={amountError}
        >
          {(control) => (
            <Input
              {...control}
              inputMode="numeric"
              autoComplete="off"
              placeholder="1500000"
              value={amount}
              className="min-h-11 sm:min-h-9"
              onChange={(event) => {
                setAmount(event.target.value);
                setAmountError(undefined);
              }}
            />
          )}
        </FormField>
        {parsedAmount && (
          <p className="-mt-4 text-sm text-muted-foreground">{t.amountPreview(formatCopMinor(parsedAmount))}</p>
        )}

        <FormField
          id="bid-document-ref"
          label={t.documentRef}
          hint={t.documentRefHint}
          error={refError}
        >
          {(control) => (
            <Input
              {...control}
              autoComplete="off"
              value={documentRef}
              className="min-h-11 sm:min-h-9"
              onChange={(event) => {
                setDocumentRef(event.target.value);
                setRefError(undefined);
              }}
            />
          )}
        </FormField>

        <div className="flex flex-col gap-2">
          <label
            className={cn(
              "flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border p-3 text-sm sm:min-h-9",
              "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
              terms && "border-primary bg-primary/5",
            )}
          >
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-primary"
              checked={terms}
              aria-invalid={Boolean(termsError)}
              aria-describedby={termsError ? "bid-terms-error" : undefined}
              onChange={(event) => {
                setTerms(event.target.checked);
                setTermsError(undefined);
              }}
            />
            <span>{t.terms}</span>
          </label>
          {termsError && (
            <p id="bid-terms-error" role="alert" className="text-sm text-destructive">
              {termsError}
            </p>
          )}
        </div>
      </fieldset>

      {problem && <StateMessage variant="error" message={problem.message} />}
      {mutation.isPending && (
        <Alert>
          <AlertDescription>{t.submitPending}</AlertDescription>
        </Alert>
      )}

      {!locked && (
        <SubmitButton
          className="min-h-11 self-start sm:min-h-8"
          pending={mutation.isPending}
          done={mutation.isSuccess}
          pendingLabel={t.submitPending}
          doneLabel={t.submitDone}
        >
          {t.submit}
        </SubmitButton>
      )}
    </form>
  );
}
