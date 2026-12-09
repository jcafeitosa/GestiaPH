import { useState, type SubmitEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage, NETWORK_ERROR } from "@/components/auth/auth-messages";

export function ResetPasswordForm() {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("password") ?? "");
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError("El enlace no es válido. Solicite uno nuevo.");
      return;
    }
    if (newPassword !== String(form.get("confirm") ?? "")) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const { error: authError } = await authClient.resetPassword({ newPassword, token });
      if (authError) {
        setError(authErrorMessage(authError));
        setPending(false);
        return;
      }
      setDone(true);
    } catch {
      setError(NETWORK_ERROR);
    }
    setPending(false);
  }

  if (done) {
    return (
      <div role="status" className="grid gap-4 text-sm">
        <p className="rounded-md border bg-secondary/40 p-4">Su contraseña fue actualizada.</p>
        <a href="/login" className="font-medium text-primary hover:underline">Ingresar con la nueva contraseña</a>
      </div>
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
        <Label htmlFor="password">Nueva contraseña</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
        <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm">Confirmar contraseña</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Guardando…" : "Guardar contraseña"}
      </Button>
    </form>
  );
}
