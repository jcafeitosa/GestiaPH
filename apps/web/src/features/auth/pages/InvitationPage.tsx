import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/auth/client.ts";
import { changeActiveCoproperty } from "@/auth/active-coproperty.ts";
import { ApiError, apiPost } from "@/api/client.ts";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { authStrings } from "../strings.ts";
import { verificationCallbackUrl } from "../verification.ts";

const t = authStrings.invitation;

// Mirrors the API contract: the token is 16–128 characters after trimming.
const TOKEN_MIN = 16;
const TOKEN_MAX = 128;

type AcceptResult = { coproperty_id: string; roles: string[] };

/** Maps an API failure to a fixed message. Server text is never shown. */
function acceptErrorMessage(err: unknown): string {
  if (!(err instanceof ApiError)) return t.error;
  switch (err.status) {
    case 401:
      return t.sessionExpired;
    case 403:
      return err.code === "email_not_verified" ? t.unverified : t.forbidden;
    case 404:
      return t.notFound;
    case 409:
      if (err.code === "membership_exists") return t.alreadyMember;
      return err.code === "invitation_not_pending" ? t.used : t.error;
    case 410:
      return t.expired;
    case 501:
      return t.unavailable;
    default:
      return t.error;
  }
}

export default function InvitationPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const validToken = token.length >= TOKEN_MIN && token.length <= TOKEN_MAX;

  const { data: session, isPending } = authClient.useSession();

  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  if (!validToken) {
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <StateMessage variant="error" message={t.missing} />
      </div>
    );
  }

  if (isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t.checking}
      </p>
    );
  }

  const user = session?.user;
  const nextPath = `/invitacion?token=${encodeURIComponent(token)}`;

  if (!user) {
    return (
      <div className="grid gap-6">
        <header className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.subtitle}</p>
        </header>
        <nav className="grid gap-2">
          <Button asChild>
            <Link to={`/entrar?next=${encodeURIComponent(nextPath)}`}>{t.signIn}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={`/cadastro?next=${encodeURIComponent(nextPath)}`}>{t.signUp}</Link>
          </Button>
        </nav>
      </div>
    );
  }

  async function onAccept() {
    setError(null);
    setPending(true);
    try {
      const result = await apiPost<AcceptResult>("/v1/memberships/invitations/accept", { token }, { skipUnauthorizedHandler: true });
      changeActiveCoproperty(qc, result.coproperty_id);
      navigate("/", { replace: true });
    } catch (err) {
      setError(acceptErrorMessage(err));
    } finally {
      setPending(false);
    }
  }

  async function onResend() {
    setResent(false);
    try {
      const { error: authError } = await authClient.sendVerificationEmail({
        email: user?.email ?? "",
        callbackURL: verificationCallbackUrl(nextPath),
      });
      setResent(!authError);
    } catch {
      setResent(false);
    }
  }

  const unverified = user.emailVerified === false;

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </header>

      {unverified ? (
        <div className="grid gap-3">
          <Alert>
            <AlertDescription>{t.unverified}</AlertDescription>
          </Alert>
          <Button type="button" variant="outline" onClick={onResend}>
            {authStrings.signIn.resend}
          </Button>
          {resent && (
            <p role="status" className="text-sm text-muted-foreground">
              {authStrings.signIn.resendDone}
            </p>
          )}
        </div>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void onAccept();
          }}
        >
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <SubmitButton
            pending={pending}
            done={false}
            pendingLabel={t.pending}
            doneLabel={t.accept}
            disabled={pending}
          >
            {t.accept}
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
