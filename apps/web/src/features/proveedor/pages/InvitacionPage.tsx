import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { ThemeToggle } from "@/components/app/ThemeToggle.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { esCO } from "@/locales/es-CO.ts";
import { formatDateTime } from "@/lib/format.ts";
import { BidSubmitForm } from "../components/BidSubmitForm.tsx";
import { isFutureInstant } from "../format.ts";
import {
  clearTokenFragment,
  forgetInvitationToken,
  readStoredInvitationToken,
  storeInvitationToken,
  tokenFromFragment,
} from "../invitation-token.ts";
import { applyInvitationMetaTags } from "../invitation-meta.ts";
import { proveedorStrings } from "../strings.ts";
import { fetchVendorBidInvitation, type VendorBidReceipt } from "../vendor-client.ts";

const t = proveedorStrings.invitation;
const common = proveedorStrings.common;

type Step = "landing" | "bid" | "confirmed";

/** Maps a failed lookup to a user-facing state. Invalid, expired and used tokens share one message. */
function lookupFailure(err: unknown): { message: string; retryable: boolean } {
  if (err instanceof ApiError) {
    if (err.status === 404) return { message: proveedorStrings.tokenInvalid, retryable: false };
    if (err.status === 410) return { message: t.closed, retryable: false };
    if (err.status === 501) return { message: t.notAvailable, retryable: false };
    if (err.status >= 500) return { message: common.serverError, retryable: true };
  }
  if (err instanceof TypeError) return { message: common.networkError, retryable: true };
  return { message: t.loadError, retryable: true };
}

/**
 * Public landing for a vendor invitation, /proveedor/invitacion#<token>. No account, no session. The token is read from
 * the fragment, kept for this tab in sessionStorage, and then removed from the address bar (B3). A reload therefore keeps
 * the link (the fragment is already gone); the stored token is forgotten after a successful submission.
 */
export default function InvitacionPage() {
  const [token] = useState(() => {
    const fromFragment = tokenFromFragment(window.location.hash);
    if (fromFragment) {
      storeInvitationToken(window.sessionStorage, fromFragment);
      return fromFragment;
    }
    return readStoredInvitationToken(window.sessionStorage);
  });
  const [step, setStep] = useState<Step>("landing");
  const [receipt, setReceipt] = useState<VendorBidReceipt | null>(null);

  useEffect(() => {
    clearTokenFragment(window);
  }, []);

  // RF-108 (#380): noindex + no-referrer on the document while the invitation is open
  // (the nginx location sends the same directives as headers; see invitation-meta.ts).
  useEffect(() => applyInvitationMetaTags(document), []);

  // A 404 or 410 will not change on retry, so the query never retries on its own. Without a token nothing is sent.
  const invitation = useQuery({
    queryKey: ["vendor-bid-invitation", token],
    queryFn: () => fetchVendorBidInvitation(token),
    retry: false,
    enabled: token.length > 0,
  });

  let content;
  if (token.length === 0) {
    content = <StateMessage variant="error" message={proveedorStrings.tokenInvalid} />;
  } else if (invitation.isPending) {
    content = (
      <div role="status" aria-live="polite" className="grid gap-4">
        <span className="sr-only">{common.loading}</span>
        <Skeleton className="h-6 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  } else if (invitation.isError) {
    const failure = lookupFailure(invitation.error);
    content = (
      <StateMessage
        variant="error"
        message={failure.message}
        retryLabel={failure.retryable ? common.retry : undefined}
        onRetry={failure.retryable ? () => void invitation.refetch() : undefined}
      />
    );
  } else {
    const { scope_title: scope, closes_at: closesAt } = invitation.data;
    const open = isFutureInstant(closesAt);

    if (!open) {
      content = <StateMessage variant="error" message={t.closed} />;
    } else if (step === "confirmed" && receipt) {
      content = (
        <Alert>
          <AlertTitle>{proveedorStrings.confirmation.title}</AlertTitle>
          <AlertDescription className="grid gap-2">
            <p>
              {receipt.reference_code
                ? proveedorStrings.confirmation.withReference(receipt.reference_code)
                : proveedorStrings.confirmation.withoutReference}
            </p>
            <p className="text-muted-foreground">{proveedorStrings.confirmation.keepReference}</p>
            <p className="text-muted-foreground">
              {proveedorStrings.confirmation.submittedAt(formatDateTime(receipt.submitted_at))}
            </p>
          </AlertDescription>
        </Alert>
      );
    } else if (step === "bid") {
      content = (
        <BidSubmitForm
          token={token}
          onSubmitted={(next) => {
            forgetInvitationToken(window.sessionStorage);
            setReceipt(next);
            setStep("confirmed");
          }}
        />
      );
    } else {
      content = (
        <div className="grid gap-6">
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold tracking-tight">{t.title}</h2>
            <p className="text-sm text-muted-foreground">{t.description}</p>
          </div>

          <div className="grid gap-1 rounded-md border border-border p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{t.scopeLabel}</p>
            <p className="text-base font-medium">{scope.trim() || t.empty}</p>
          </div>

          <p className="text-sm">
            <span className="font-medium">{common.deadlineLabel}: </span>
            {formatDateTime(closesAt)} <span className="text-muted-foreground">({common.deadlineZone})</span>
          </p>

          <p className="text-sm text-muted-foreground">{t.noAccount}</p>

          <Button className="min-h-11 sm:min-h-9" onClick={() => setStep("bid")} disabled={!scope.trim()}>
            {t.continue}
          </Button>
        </div>
      );
    }
  }

  return (
    <div className="grid gap-6">
      <header className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">
          {esCO.brand} · {proveedorStrings.brandSuffix}
        </p>
        <ThemeToggle />
      </header>
      {content}
    </div>
  );
}
