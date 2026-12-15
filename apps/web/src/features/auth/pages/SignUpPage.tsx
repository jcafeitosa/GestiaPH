import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authClient } from "@/auth/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Input } from "@/ui/input.tsx";
import { authStrings } from "../strings.ts";
import { enabledSocialProviders } from "../social-providers.ts";
import { safeNext } from "../safe-next.ts";
import { verificationCallbackUrl } from "../verification.ts";

const t = authStrings.signUp;
const socialProviders = enabledSocialProviders();

export default function SignUpPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const signInHref = next === "/" ? "/entrar" : `/entrar?next=${encodeURIComponent(next)}`;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const { error: authError } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        callbackURL: verificationCallbackUrl(next),
      });
      if (authError) {
        setError(t.error);
        return;
      }
      setPassword("");
      setDone(true);
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t.doneTitle}</h1>
        <p role="status" className="text-sm text-muted-foreground">
          {t.doneBody}
        </p>
        <Link to={signInHref} className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">
          {t.goSignIn}
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-1 text-left">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </header>

      <form className="grid gap-4" onSubmit={onSubmit} noValidate>
        <FormField id="signup-name" label={t.name}>
          {(control) => (
            <Input
              {...control}
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </FormField>
        <FormField id="signup-email" label={t.email}>
          {(control) => (
            <Input
              {...control}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </FormField>
        <FormField id="signup-password" label={t.password} hint={t.passwordHint}>
          {(control) => (
            <Input
              {...control}
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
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

      {socialProviders.length > 0 && (
        <div className="grid gap-3">
          <div className="flex items-center gap-3 text-xs uppercase text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {authStrings.signIn.socialSeparator}
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid gap-2">
            {socialProviders.map((provider) => (
              <Button key={provider} type="button" variant="outline" onClick={() => authClient.signIn.social({ provider, callbackURL: safeNext(next) })}>
                {authStrings.signIn.socialLabel} {provider === "google" ? "Google" : provider === "apple" ? "Apple" : "Microsoft"}
              </Button>
            ))}
          </div>
        </div>
      )}

      <nav className="border-t pt-5 text-center text-sm text-muted-foreground">
        <Link to={signInHref} className="inline-flex min-h-11 items-center justify-center text-primary underline-offset-4 hover:underline">
          {t.goSignIn}
        </Link>
      </nav>
    </div>
  );
}
