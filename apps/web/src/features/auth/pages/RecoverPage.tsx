import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { authClient } from "@/auth/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Input } from "@/ui/input.tsx";
import { authStrings } from "../strings.ts";

const t = authStrings.recover;

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      // The API answers the same way whether or not the email exists, so the reply stays neutral.
      const { error: authError } = await authClient.requestPasswordReset({ email: email.trim() });
      if (authError) setError(t.error);
      else setDone(true);
    } catch {
      setError(t.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <p className="text-sm text-muted-foreground">{t.subtitle}</p>
      </header>

      {done ? (
        <p role="status" className="rounded-md bg-status-info-bg p-3 text-sm text-status-info">
          {t.done}
        </p>
      ) : (
        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <FormField id="recover-email" label={t.email}>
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
      )}

      <nav className="text-sm">
        <Link to="/entrar" className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">
          {t.goSignIn}
        </Link>
      </nav>
    </div>
  );
}
