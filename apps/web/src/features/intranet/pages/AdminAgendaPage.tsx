import { useState, type FormEvent } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select";
import { Textarea } from "@/ui/textarea";
import { cancelEvent, createEvent, fetchEventsPage } from "../api.ts";

const t = intranetEs.agendaAdmin;

// The form's datetime-local values are wall time in the copropiedad (America/Bogota,
// fixed UTC-05:00, no DST), not in the admin's browser zone: an admin outside Bogota
// must create the event at the hour residents will see. Returns epoch ms, NaN if invalid.
function bogotaLocalToMs(value: string): number {
  const withSeconds = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00` : value;
  return Date.parse(`${withSeconds}-05:00`);
}

export default function AdminAgendaPage() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ title: "", description: "", location: "", audience: "all", starts: "", ends: "" });
  const [formError, setFormError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const key = ["intranet", copropertyId, "events"];
  const query = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchEventsPage({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null,
  });
  const create = useMutation({
    mutationFn: () =>
      createEvent({
        title: form.title,
        description: form.description,
        location: form.location.trim() || null,
        audience: form.audience as "all" | "owners",
        starts_at: new Date(bogotaLocalToMs(form.starts)).toISOString(),
        ends_at: new Date(bogotaLocalToMs(form.ends)).toISOString(),
      }),
    onSuccess: () => {
      setFormError(null);
      setForm({ title: "", description: "", location: "", audience: "all", starts: "", ends: "" });
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (err) => setFormError(err instanceof ApiError && err.status === 400 ? t.invalid : t.saveError),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => cancelEvent(id),
    onSuccess: () => {
      setCancelError(null);
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (err) => setCancelError(err instanceof ApiError && err.status === 409 ? t.locked : t.cancelError),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const starts = bogotaLocalToMs(form.starts);
    const ends = bogotaLocalToMs(form.ends);
    const span = ends - starts;
    if (Number.isNaN(starts) || Number.isNaN(ends) || span <= 0 || span > 14 * 24 * 3600_000 || starts <= Date.now()) {
      setFormError(t.invalid);
      return;
    }
    setFormError(null);
    if (copropertyId !== null) create.mutate();
  }
  const events = query.data?.pages.flatMap((p) => p.items) ?? [];
  const forbidden = query.error instanceof ApiError && query.error.status === 403;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle>{t.form.title}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
            <FormField id="event-title" label={t.form.titleField}>
              {(c) => <Input {...c} required maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />}
            </FormField>
            <FormField id="event-audience" label={t.form.audience}>
              {(c) => (
                <NativeSelect {...c} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                  <NativeSelectOption value="all">{intranetEs.audiences.all}</NativeSelectOption>
                  <NativeSelectOption value="owners">{intranetEs.audiences.owners}</NativeSelectOption>
                </NativeSelect>
              )}
            </FormField>
            <FormField id="event-starts" label={t.form.starts}>
              {(c) => <Input {...c} required type="datetime-local" value={form.starts} onChange={(e) => setForm({ ...form, starts: e.target.value })} />}
            </FormField>
            <FormField id="event-ends" label={t.form.ends}>
              {(c) => <Input {...c} required type="datetime-local" value={form.ends} onChange={(e) => setForm({ ...form, ends: e.target.value })} />}
            </FormField>
            <FormField id="event-location" label={t.form.location}>
              {(c) => <Input {...c} maxLength={200} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />}
            </FormField>
            <FormField id="event-description" label={t.form.description}>
              {(c) => <Textarea {...c} maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
            </FormField>
            <div className="md:col-span-2">
              <SubmitButton pending={create.isPending} done={create.isSuccess} pendingLabel={t.form.saving} doneLabel={t.form.saved} className="min-h-11 md:min-h-9">
                {t.form.submit}
              </SubmitButton>
            </div>
            {formError ? <p role="alert" className="text-sm text-destructive md:col-span-2">{formError}</p> : null}
          </form>
        </CardContent>
      </Card>

      {forbidden ? (
        <StateMessage variant="error" message={intranetEs.feed.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" message={t.loadError} retryLabel={intranetEs.feed.retry} onRetry={() => query.refetch()} />
      ) : events.length === 0 && !query.isPending ? (
        <StateMessage variant="empty" message={t.empty} />
      ) : (
        <>
        {cancelError ? <StateMessage variant="error" message={cancelError} /> : null}
        <ul className="flex flex-col gap-3" aria-label={t.listCaption}>
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div>
                <p className="font-medium">{e.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(e.starts_at)} · {e.status === "cancelled" ? t.cancelled : t.scheduled}
                </p>
              </div>
              {e.status === "scheduled" && new Date(e.starts_at) > new Date() ? (
                <Button variant="outline" size="sm" className="min-h-11 md:min-h-8" disabled={cancel.isPending} onClick={() => cancel.mutate(e.id)}>
                  {t.cancel}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
        {query.hasNextPage ? (
          <div>
            <Button variant="outline" className="min-h-11 md:min-h-9" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
              {query.isFetchingNextPage ? intranetEs.feed.morePending : intranetEs.feed.more}
            </Button>
          </div>
        ) : null}
        </>
      )}
    </div>
  );
}
