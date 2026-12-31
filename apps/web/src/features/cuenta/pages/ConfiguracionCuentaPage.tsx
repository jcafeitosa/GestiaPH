import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { configuracionCuentaEs as t } from "@/locales/es-CO/configuracion-cuenta.ts";
import { Label } from "@/ui/label";
import { NativeSelect } from "@/ui/native-select";
import { Switch } from "@/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";
import { type Preferencias, PREFERENCIAS_POR_DEFECTO, preferenciasApi } from "../preferencias.ts";

const QUERY_KEY = ["me", "preferences"] as const;

/**
 * Settings page of the account (OpenBot integration, ADR-055 section 9.1). Only the personal tab exists in
 * fatia 1; server, billing and agent tabs arrive in later slices, so no placeholder tab is shown.
 */
export default function ConfiguracionCuentaPage() {
  const queryClient = useQueryClient();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: preferenciasApi.obtener });
  const prefs: Preferencias = query.data ?? PREFERENCIAS_POR_DEFECTO;

  const guardar = useMutation({
    mutationFn: preferenciasApi.guardar,
    onSuccess: (guardado) => {
      queryClient.setQueryData(QUERY_KEY, guardado);
      setMensaje(t.guardado);
    },
    onError: () => setMensaje(t.error),
  });

  function cambiar(parcial: Partial<Preferencias>) {
    guardar.mutate({ ...prefs, ...parcial });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.titulo} description={t.descripcion} />
      <Tabs defaultValue="preferencias">
        <TabsList>
          <TabsTrigger value="preferencias">{t.pestanas.preferencias}</TabsTrigger>
        </TabsList>
        <TabsContent value="preferencias" className="flex flex-col gap-6 pt-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="pref-idioma">{t.idioma.etiqueta}</Label>
            <NativeSelect id="pref-idioma" value={prefs.idioma} disabled={!query.isSuccess || guardar.isPending} onChange={(e) => cambiar({ idioma: e.target.value as Preferencias["idioma"] })}>
              <option value="es-CO">{t.idioma.es}</option>
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="pref-envio">{t.atajoEnvio.etiqueta}</Label>
            <NativeSelect
              id="pref-envio"
              value={prefs.atajoEnvio}
              disabled={!query.isSuccess || guardar.isPending}
              onChange={(e) => cambiar({ atajoEnvio: e.target.value as Preferencias["atajoEnvio"] })}
            >
              <option value="enter">{t.atajoEnvio.enter}</option>
              <option value="ctrl-enter">{t.atajoEnvio.ctrlEnter}</option>
            </NativeSelect>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="pref-sonido">{t.sonido.etiqueta}</Label>
              <p className="text-muted-foreground text-sm">{t.sonido.ayuda}</p>
            </div>
            <Switch
              id="pref-sonido"
              checked={prefs.sonido}
              disabled={!query.isSuccess || guardar.isPending}
              onCheckedChange={(v) => cambiar({ sonido: v })}
            />
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="pref-notif">{t.notificaciones.etiqueta}</Label>
              <p className="text-muted-foreground text-sm">{t.notificaciones.ayuda}</p>
            </div>
            <Switch
              id="pref-notif"
              checked={prefs.notificaciones}
              disabled={!query.isSuccess || guardar.isPending}
              onCheckedChange={(v) => cambiar({ notificaciones: v })}
            />
          </div>
          <p role="status" aria-live="polite" className="text-muted-foreground text-sm">
            {query.isError ? t.errorCarga : query.isPending ? t.cargando : mensaje}
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
