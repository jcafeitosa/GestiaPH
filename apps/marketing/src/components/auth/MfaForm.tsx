import { useState, type SubmitEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-messages";

const appUrl = import.meta.env.PUBLIC_APP_URL;

export function MfaForm() {
  const [pending, setPending] = useState(false);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    setPending(true);
    setError(null);
    try {
      const result = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code })
        : await authClient.twoFactor.verifyTotp({ code, trustDevice: true });
      if (result.error) {
        setError(authErrorMessage(result.error));
        setPending(false);
        return;
      }
      window.location.assign(appUrl);
    } catch {
      setError(NETWORK_ERROR);
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-2">
        <Label htmlFor="code">{useBackupCode ? "Código de respaldo" : "Código de verificación"}</Label>
        <Input
          id="code"
          name="code"
          inputMode={useBackupCode ? "text" : "numeric"}
          autoComplete="one-time-code"
          required
          aria-invalid={error ? true : undefined}
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Verificando…" : "Verificar"}
      </Button>
      <button
        type="button"
        className="text-center text-sm text-primary hover:underline"
        onClick={() => {
          setUseBackupCode((value) => !value);
          setError(null);
        }}
      >
        {useBackupCode ? "Usar código de la aplicación" : "Usar un código de respaldo"}
      </button>
    </form>
  );
}
