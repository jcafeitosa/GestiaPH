import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { bogotaLocalToIso, isFutureInstant } from "../format.ts";
import { proveedorStrings } from "../strings.ts";
import { createVendorInvitation, type VendorInvitationIssued } from "../vendor-client.ts";

const t = proveedorStrings.admin.invite;
const common = proveedorStrings.common;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function issueError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return proveedorStrings.admin.errors.forbidden;
    if (err.status === 422) return proveedorStrings.admin.errors.invalidData;
    if (err.status >= 500) return common.serverError;
  }
  if (err instanceof TypeError) return common.networkError;
  return common.serverError;
}

type Fields = { scope: string; email: string; closesAt: string };

export default function AdminInvitacionesPage() {
  const [fields, setFields] = useState<Fields>({ scope: "", email: "", closesAt: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});

  const mutation = useMutation({
    mutationFn: createVendorInvitation,
  });

  const issued: VendorInvitationIssued | undefined = mutation.data;
  const inviteLink =
    issued?.token !== undefined ? `${window.location.origin}/proveedor/invitacion#${issued.token}` : undefined;

  const update = (key: keyof Fields, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const scope = fields.scope.trim();
    const email = fields.email.trim().toLowerCase();
    const closesAtIso = bogotaLocalToIso(fields.closesAt);

    const next: Partial<Record<keyof Fields, string>> = {
      scope: scope.length >= 3 && scope.length <= 200 ? undefined : t.scopeInvalid,
      email: EMAIL_PATTERN.test(email) ? undefined : t.contactInvalid,
      closesAt: !closesAtIso ? t.closesAtInvalid : isFutureInstant(closesAtIso) ? undefined : t.closesAtPast,
    };
    setErrors(next);
    if (next.scope || next.email || next.closesAt || !closesAtIso) return;

    mutation.mutate({ scope_title: scope, contact_email: email, closes_at: closesAtIso });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <Card className="max-w-2xl">
        <CardContent>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            <FormField id="vendor-scope" label={t.scope} hint={t.scopeHint} error={errors.scope}>
              {(control) => (
                <Input
                  {...control}
                  autoComplete="off"
                  value={fields.scope}
                  className="min-h-11 sm:min-h-9"
                  onChange={(event) => update("scope", event.target.value)}
                />
              )}
            </FormField>

            <FormField id="vendor-contact-email" label={t.contactEmail} hint={t.contactHint} error={errors.email}>
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={fields.email}
                  className="min-h-11 sm:min-h-9"
                  onChange={(event) => update("email", event.target.value)}
                />
              )}
            </FormField>

            <FormField id="vendor-closes-at" label={t.closesAt} hint={t.closesAtHint} error={errors.closesAt}>
              {(control) => (
                <Input
                  {...control}
                  type="datetime-local"
                  value={fields.closesAt}
                  className="min-h-11 sm:min-h-9"
                  onChange={(event) => update("closesAt", event.target.value)}
                />
              )}
            </FormField>

            {mutation.isError && <StateMessage variant="error" message={issueError(mutation.error)} />}

            <SubmitButton
              className="min-h-11 self-start sm:min-h-8"
              pending={mutation.isPending}
              done={mutation.isSuccess}
              pendingLabel={t.pending}
              doneLabel={t.done}
            >
              {t.submit}
            </SubmitButton>
          </form>

          {issued && (
            <div role="status" className="mt-6 grid gap-3">
              <Alert>
                <AlertDescription>
                  {t.issued(issued.scope_title)} {common.deadlineLabel}: {formatDateTime(issued.closes_at)} ({common.deadlineZone}).
                </AlertDescription>
              </Alert>
              {inviteLink ? (
                <InvitationLink key={inviteLink} link={inviteLink} />
              ) : (
                <StateMessage variant="error" message={t.linkMissing} />
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InvitationLink({ link }: { link: string }) {
  const [copyStatus, setCopyStatus] = useState<"idle" | "pending" | "copied" | "failed">("idle");

  const copyLink = async () => {
    setCopyStatus("pending");
    try {
      await navigator.clipboard.writeText(link);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  };

  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">{t.linkLabel}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input readOnly value={link} aria-label={t.linkLabel} className="min-h-11 font-mono text-xs sm:min-h-9" />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 sm:min-h-9"
          disabled={copyStatus === "pending"}
          onClick={() => void copyLink()}
        >
          {copyStatus === "copied" ? t.linkCopied : t.linkCopy}
        </Button>
      </div>
      {copyStatus === "failed" && <StateMessage variant="error" message={t.linkCopyFailed} />}
    </div>
  );
}
