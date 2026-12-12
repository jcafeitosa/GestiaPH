import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { authClient } from "@/auth/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { ThemeToggle } from "@/components/app/ThemeToggle.tsx";
import { Input } from "@/ui/input.tsx";
import { safeNext } from "../safe-next.ts";
import { signInOutcome } from "../sign-in-outcome.ts";
import { enabledSocialProviders } from "../social-providers.ts";
import { authStrings } from "../strings.ts";
import { verificationCallbackUrl } from "../verification.ts";

const t = authStrings.signIn;

type ResendState = "idle" | "pending" | "done" | "error";

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const socialProviders = enabledSocialProviders();
  const next = safeNext(params.get("next"));
  const session = authClient.useSession();
  const verified = params.get("verificado") === "1";
  const linkError = params.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [resend, setResend] = useState<ResendState>("idle");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setUnverified(false);
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      const outcome = signInOutcome(result);
      if (outcome.kind === "unverified") {
        setUnverified(true);
        return;
      }
      if (outcome.kind === "error") {
        setError(t.error);
        return;
      }
      setPassword("");
      // Accounts with a second factor get a challenge before the session exists.
      if (outcome.kind === "second-factor") {
        navigate(`/mfa?next=${encodeURIComponent(next)}`, { replace: true });
        return;
      }
      // Refresh the shared session before navigating: AuthGate reads the same cache, and a stale null
      // there would bounce the user back to /entrar without `next`.
      await session.refetch();
      navigate(next, { replace: true });
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }

  async function onResend() {
    setResend("pending");
    try {
      const { error: authError } = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: verificationCallbackUrl(params.get("next")),
      });
      setResend(authError ? "error" : "done");
    } catch {
      setResend("error");
    }
  }

  const showResend = unverified || linkError === "TOKEN_EXPIRED" || linkError === "INVALID_TOKEN";

  // The single sign-in entry: an already signed-in user never sees the form again.
  if (session.data) return <Navigate to={next} replace />;

  return (
    <div className="grid gap-6">
      <header className="flex items-start justify-between gap-4">
        <div className="grid gap-1 text-left">
          <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
          <p className="text-sm text-muted-foreground">{t.subtitle}</p>
        </div>
        <ThemeToggle />
      </header>

      {verified && (
        <p role="status" className="rounded-md bg-status-success-bg p-3 text-sm text-status-success">
          {t.verified}
        </p>
      )}
      {linkError === "TOKEN_EXPIRED" && (
        <Alert variant="destructive">
          <AlertDescription>{t.linkExpired}</AlertDescription>
        </Alert>
      )}
      {linkError === "INVALID_TOKEN" && (
        <Alert variant="destructive">
          <AlertDescription>{t.linkInvalid}</AlertDescription>
        </Alert>
      )}

      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormField id="login-email" label={t.email}>
          {(control) => (
            <Input
              {...control}
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </FormField>
        <FormField id="login-password" label={t.password}>
          {(control) => (
            <Input
              {...control}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </FormField>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {unverified && (
          <Alert>
            <AlertDescription>{t.unverified}</AlertDescription>
          </Alert>
        )}

        <SubmitButton
          pending={pending}
          done={false}
          pendingLabel={t.pending}
          doneLabel={t.submit}
          disabled={pending}
        >
          {t.submit}
        </SubmitButton>
      </form>

      {showResend && (
        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onResend}
            disabled={!email.trim() || resend === "pending"}
          >
            {resend === "pending" ? t.resendPending : t.resend}
          </Button>
          {resend === "done" && (
            <p role="status" className="text-sm text-muted-foreground">
              {t.resendDone}
            </p>
          )}
          {resend === "error" && (
            <p role="alert" className="text-sm text-destructive">
              {t.resendError}
            </p>
          )}
        </div>
      )}

      {socialProviders.length > 0 && (
        <div className="grid gap-3">
          <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {authStrings.signIn.socialSeparator}
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid gap-2">
            {socialProviders.map((provider) => (
              <Button key={provider} type="button" variant="outline" onClick={() => authClient.signIn.social({ provider, callbackURL: next })}>
                {authStrings.signIn.socialLabel} {provider === "google" ? "Google" : provider === "apple" ? "Apple" : "Microsoft"}
              </Button>
            ))}
          </div>
        </div>
      )}

      <nav className="grid gap-3 border-t pt-5 text-center text-sm text-muted-foreground">
        <Link to="/recuperar" className="inline-flex min-h-11 items-center justify-center text-primary underline-offset-4 hover:underline">
          {t.forgot}
        </Link>
        <Link to="/registro" className="inline-flex min-h-11 items-center justify-center text-primary underline-offset-4 hover:underline">
          {t.goSignUp}
        </Link>
      </nav>
    </div>
  );
}
