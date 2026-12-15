import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { authClient } from "@/auth/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Input } from "@/ui/input.tsx";
import { authStrings } from "../strings.ts";

const t = authStrings.reset;

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!token) {
    return (
      <div className="grid gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{t.title}</h1>
        <StateMessage variant="error" message={t.invalidToken} />
        <Link to="/recuperar" className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">
          {t.requestNew}
        </Link>
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const { error: authError } = await authClient.resetPassword({
        newPassword: password,
        token: token ?? undefined,
      });
      if (authError) {
        setError(authError.code === "INVALID_TOKEN" ? t.invalidToken : t.error);
      } else {
        setPassword("");
        setDone(true);
      }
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
        <div className="grid gap-4">
          <p role="status" className="rounded-md bg-status-success-bg p-3 text-sm text-status-success">
            {t.done}
          </p>
          <Link to="/entrar" className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">
            {t.goSignIn}
          </Link>
        </div>
      ) : (
        <form className="grid gap-4" onSubmit={onSubmit} noValidate>
          <FormField id="reset-password" label={t.password} hint={t.passwordHint}>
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
          {error === t.invalidToken && (
            <Link to="/recuperar" className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-4 hover:underline">
              {t.requestNew}
            </Link>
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
    </div>
  );
}
