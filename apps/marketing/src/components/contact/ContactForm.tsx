import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const apiUrl = import.meta.env.PUBLIC_API_URL;

const messages: Record<string, string> = {
  invalid_name: "Indique su nombre.",
  invalid_email: "Indique un correo válido.",
  invalid_company: "Indique el nombre de su empresa o administradora.",
  invalid_units: "Indique un número válido de unidades.",
  invalid_message: "El mensaje es demasiado largo.",
};

const GENERIC_ERROR = "No pudimos enviar su solicitud. Intente de nuevo en unos minutos.";

export function ContactForm() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/v1/public/contact`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          company: form.get("company"),
          units: Number(form.get("units")),
          message: form.get("message"),
        }),
      });
      if (res.status === 202) {
        setSent(true);
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(messages[body.error ?? ""] ?? GENERIC_ERROR);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <p role="status" className="rounded-md border border-primary/30 bg-primary/5 p-4 text-sm">
        Recibimos su solicitud. Nuestro equipo se comunicará con usted pronto.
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
        <Label htmlFor="name">Nombre completo</Label>
        <Input id="name" name="name" autoComplete="name" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">Correo electrónico</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="company">Empresa o administradora</Label>
        <Input id="company" name="company" autoComplete="organization" required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="units">Unidades que gestiona</Label>
        <Input id="units" name="units" type="number" inputMode="numeric" min={1} max={100000} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="message">Mensaje (opcional)</Label>
        <textarea
          id="message"
          name="message"
          maxLength={1000}
          rows={4}
          className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Enviando…" : "Solicitar demostración"}
      </Button>
    </form>
  );
}
