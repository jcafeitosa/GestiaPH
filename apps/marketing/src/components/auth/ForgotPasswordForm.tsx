import { useState, type SubmitEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NETWORK_ERROR } from "@/components/auth/auth-messages";

const siteUrl = import.meta.env.PUBLIC_SITE_URL;

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const { error: authError } = await authClient.requestPasswordReset({
        email: String(form.get("email") ?? ""),
        redirectTo: `${siteUrl}/restablecer`,
      });
      if (authError) {
        setError(NETWORK_ERROR);
        setPending(false);
        return;
      }
      setSent(true);
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  if (sent) {
    return (
      <p role="status" className="rounded-md border bg-secondary/40 p-4 text-sm">
        Si el correo está registrado, recibirá un enlace para restablecer su contraseña en unos minutos.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-2">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Enviando…" : "Enviar enlace"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        <a href="/login" className="font-medium text-primary hover:underline">Volver a ingresar</a>
      </p>
    </form>
  );
}
