import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { fetchAllUnits, unitsQueryKey } from "@/features/directorio/unidades-api.ts";
import { formatDateTime } from "@/lib/format.ts";
import { comunicacionesEs as t } from "@/locales/es-CO/comunicaciones.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import {
  announcementCapabilities,
  comunicacionesKeys,
  createAnnouncement,
  fetchAnnouncements,
  markAnnouncementRead,
  type Announcement,
  type AnnouncementLayer,
} from "../api.ts";
import { draftAudience, draftValid, sortAnnouncements, type AnnouncementDraft } from "../logic.ts";

const selectClass = "border-input bg-background h-9 rounded-md border px-2 text-sm";
const textareaClass = "border-input bg-background rounded-md border px-3 py-2 text-sm";

function audienceLabel(item: Announcement): string {
  if (item.audience.kind === "torre") return `${t.audienceTorre} ${item.audience.tower}`;
  if (item.audience.kind === "unidad") return t.audienceUnidad;
  return t.audienceConjunto;
}

function AnnouncementCard({ item }: { item: Announcement }) {
  const layer = t.layer[item.layer as keyof typeof t.layer] ?? item.layer;
  const [marked, setMarked] = useState(false);
  const mark = useMutation({
    mutationFn: () => markAnnouncementRead(item.id),
    onSuccess: () => setMarked(true),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {layer} · {item.title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="whitespace-pre-wrap">{item.body}</p>
        <p className="text-muted-foreground">
          {audienceLabel(item)} · {t.publishedAt}: {formatDateTime(item.published_at)}
        </p>
        {marked ? (
          <p className="text-sm text-muted-foreground">{t.markedRead}</p>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={mark.isPending} onClick={() => mark.mutate()}>
            {mark.isPending ? t.markingRead : t.markRead}
          </Button>
        )}
        {mark.isError ? <p className="text-sm text-destructive">{t.markReadError}</p> : null}
      </CardContent>
    </Card>
  );
}

function CreateForm({ canPublishCrisis }: { canPublishCrisis: boolean }) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [draft, setDraft] = useState<AnnouncementDraft>({
    title: "",
    body: "",
    layer: "informativo",
    audienceKind: "conjunto",
    tower: "",
    unitId: "",
    justification: "",
    approverId: "",
    canPublishCrisis,
  });
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const units = useQuery({
    queryKey: unitsQueryKey(copropertyId),
    queryFn: fetchAllUnits,
    enabled: copropertyId !== null && draft.audienceKind === "unidad",
  });
  const create = useMutation({
    mutationFn: () =>
      createAnnouncement({
        title: draft.title.trim(),
        body: draft.body.trim(),
        layer: draft.layer,
        audience: draftAudience(draft),
        justification: draft.justification,
        approverId: draft.approverId,
      }),
    onSuccess: () => {
      setError(null);
      setNotice(t.created);
      setDraft((d) => ({ ...d, title: "", body: "", justification: "", approverId: "" }));
      void queryClient.invalidateQueries({ queryKey: comunicacionesKeys.announcements(copropertyId) });
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const set = (patch: Partial<AnnouncementDraft>) => setDraft((d) => ({ ...d, ...patch, canPublishCrisis }));
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.createTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ann-title">{t.titleLabel}</Label>
            <Input id="ann-title" required maxLength={160} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ann-body">{t.bodyLabel}</Label>
            <textarea
              id="ann-body"
              required
              maxLength={4000}
              rows={5}
              className={textareaClass}
              value={draft.body}
              onChange={(e) => set({ body: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="ann-layer">{t.layerLabel}</Label>
              <select
                id="ann-layer"
                className={selectClass}
                value={draft.layer}
                onChange={(e) => set({ layer: e.target.value as AnnouncementLayer })}
              >
                <option value="informativo">{t.layer.informativo}</option>
                <option value="urgente">{t.layer.urgente}</option>
                {canPublishCrisis ? <option value="crisis">{t.layer.crisis}</option> : null}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="ann-audience">{t.audienceLabel}</Label>
              <select
                id="ann-audience"
                className={selectClass}
                value={draft.audienceKind}
                onChange={(e) => set({ audienceKind: e.target.value as AnnouncementDraft["audienceKind"] })}
              >
                <option value="conjunto">{t.audienceConjunto}</option>
                <option value="torre">{t.audienceTorre}</option>
                <option value="unidad">{t.audienceUnidad}</option>
              </select>
            </div>
            {draft.audienceKind === "torre" ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="ann-tower">{t.towerLabel}</Label>
                <Input id="ann-tower" required maxLength={40} value={draft.tower} onChange={(e) => set({ tower: e.target.value })} />
              </div>
            ) : null}
            {draft.audienceKind === "unidad" ? (
              <div className="flex flex-col gap-1">
                <Label htmlFor="ann-unit">{t.unitLabel}</Label>
                {units.data && units.data.length > 0 ? (
                  <select
                    id="ann-unit"
                    className={selectClass}
                    value={draft.unitId || units.data[0].id}
                    onChange={(e) => set({ unitId: e.target.value })}
                  >
                    {units.data.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unitCode}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm text-muted-foreground">{units.isPending ? "…" : t.noUnits}</p>
                )}
              </div>
            ) : null}
          </div>
          {draft.layer === "crisis" ? (
            <div className="flex flex-col gap-1">
              <Label htmlFor="ann-justification">{t.justificationLabel}</Label>
              <Input
                id="ann-justification"
                required
                maxLength={500}
                value={draft.justification}
                onChange={(e) => set({ justification: e.target.value })}
              />
              <Label htmlFor="ann-approver">{t.approverLabel}</Label>
              <Input
                id="ann-approver"
                required
                maxLength={128}
                value={draft.approverId}
                onChange={(e) => set({ approverId: e.target.value })}
              />
              <p className="text-sm text-muted-foreground">{t.approverHint}</p>
              <p className="text-sm text-muted-foreground">{t.crisisHint}</p>
            </div>
          ) : null}
          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}
          {error ? <StateMessage variant="error" message={error} /> : null}
          <Button type="submit" disabled={create.isPending || !draftValid({ ...draft, unitId: draft.unitId || (units.data?.[0]?.id ?? "") })} className="self-start">
            {create.isPending ? t.creating : t.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ComunicacionesPage() {
  const copropertyId = useActiveCopropertyId();
  const membership = useActiveMembership();
  const caps = announcementCapabilities(membership.active?.roles ?? []);
  const announcements = useQuery({
    queryKey: comunicacionesKeys.announcements(copropertyId),
    queryFn: fetchAnnouncements,
    enabled: copropertyId !== null,
  });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {caps.canPublish ? <CreateForm canPublishCrisis={caps.canPublishCrisis} /> : null}
      {announcements.isError ? (
        <StateMessage variant="error" message={errorMessage(announcements.error)} />
      ) : announcements.isPending ? (
        <p className="text-sm">…</p>
      ) : announcements.data.length > 0 ? (
        sortAnnouncements(announcements.data).map((item) => <AnnouncementCard key={item.id} item={item} />)
      ) : (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      )}
    </div>
  );
}
