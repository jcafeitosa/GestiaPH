import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Eye, EyeOff, Wifi } from "lucide-react";
import { Button } from "@/ui/button";
import { fetchGuestWifiPassword, msUntilRotation } from "../guest-wifi.ts";
import { porteriaKeys } from "../api.ts";

export const guestWifiEs = {
  network: "Red de visitantes",
  password: "Contraseña del día",
  show: "Mostrar contraseña",
  hide: "Ocultar contraseña",
  copy: "Copiar contraseña",
  copied: "Contraseña copiada",
  changesAt: "Cambia a las 00:00 (hora de Bogotá)",
  unavailable: "Contraseña no disponible",
  loading: "Cargando…",
};

/** Senha do dia do convidado para o cabeçalho da portaria. Oculta por padrão; atualiza à meia-noite local. */
export default function GuestWifiHeader({ copropertyId }: { copropertyId: string | null }) {
  const queryClient = useQueryClient();
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const query = useQuery({
    queryKey: porteriaKeys.guestWifi(copropertyId),
    queryFn: fetchGuestWifiPassword,
    enabled: copropertyId !== null,
    staleTime: 60_000,
    retry: 1,
  });

  // A senha muda à meia-noite local: agenda a releitura exatamente no instante de validUntil.
  const validUntil = query.data?.validUntil;
  useEffect(() => {
    if (!validUntil) return;
    const timer = window.setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: porteriaKeys.guestWifi(copropertyId) });
    }, msUntilRotation(validUntil));
    return () => window.clearTimeout(timer);
  }, [validUntil, copropertyId, queryClient]);

  const password = query.data?.password;
  async function copy() {
    if (!password) return;
    await navigator.clipboard?.writeText(password);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-card px-3 py-2 text-sm" aria-live="polite">
      <Wifi className="size-4 text-muted-foreground" aria-hidden="true" />
      <div className="flex flex-col leading-tight">
        <span className="font-medium">{guestWifiEs.network}</span>
        <span className="text-xs text-muted-foreground">{guestWifiEs.changesAt}</span>
      </div>
      <span className="text-xs text-muted-foreground">{guestWifiEs.password}</span>
      <code className="min-w-[8ch] rounded bg-muted px-2 py-1 font-mono tabular-nums" data-testid="guest-wifi-password">
        {query.isPending && guestWifiEs.loading}
        {query.isError && guestWifiEs.unavailable}
        {password && (visible ? password : "••••••••")}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setVisible((v) => !v)}
        disabled={!password}
        aria-label={visible ? guestWifiEs.hide : guestWifiEs.show}
        aria-pressed={visible}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
      <Button type="button" variant="ghost" size="icon" onClick={copy} disabled={!password} aria-label={guestWifiEs.copy}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
    </div>
  );
}
