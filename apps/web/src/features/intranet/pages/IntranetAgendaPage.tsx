import { useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Download } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { downloadEventIcs, fetchEventsPage, rsvpEvent, type IntranetEvent } from "../api.ts";

const t = intranetEs.agenda;

export default function IntranetAgendaPage() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const query = useInfiniteQuery({
    queryKey: ["intranet", copropertyId, "events"],
    queryFn: ({ pageParam }) => fetchEventsPage({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null,
  });
  const rsvp = useMutation({
    mutationFn: ({ id, response }: { id: string; response: "going" | "not_going" }) => rsvpEvent(id, response),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ["intranet", copropertyId, "events"] });
    },
    onError: (err) => setError(err instanceof ApiError && err.status === 409 ? t.locked : t.rsvpError),
  });
  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const events = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {error ? <StateMessage variant="error" message={error} /> : null}
      {forbidden ? (
        <StateMessage variant="error" message={intranetEs.feed.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" message={t.error} retryLabel={intranetEs.feed.retry} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>
      ) : events.length === 0 ? (
        <StateMessage variant="empty" message={t.empty} />
      ) : (
        <ul className="flex flex-col gap-4" aria-label={t.title}>
          {events.map((e) => (
            <li key={e.id}>
              <EventCard
                event={e}
                pending={rsvp.isPending && rsvp.variables?.id === e.id}
                onRsvp={(response) => rsvp.mutate({ id: e.id, response })}
                onIcs={(id) => {
                  setError(null);
                  downloadEventIcs(id).catch(() => setError(t.icsError));
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {query.hasNextPage ? (
        <div>
          <Button variant="outline" className="min-h-11 md:min-h-9" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {query.isFetchingNextPage ? intranetEs.feed.morePending : intranetEs.feed.more}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function EventCard({
  event,
  pending,
  onRsvp,
  onIcs,
}: {
  event: IntranetEvent;
  pending: boolean;
  onRsvp: (r: "going" | "not_going") => void;
  onIcs: (id: string) => void;
}) {
  const cancelled = event.status === "cancelled";
  return (
    <Card className="rounded-xl">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
          <span className="text-xs text-muted-foreground">
            {formatDateTime(event.starts_at)} – {formatDateTime(event.ends_at)}
          </span>
          {cancelled ? <StatusBadge tone="warning">{t.cancelled}</StatusBadge> : null}
          {event.audience === "owners" ? <StatusBadge tone="neutral">{intranetEs.audiences.owners}</StatusBadge> : null}
        </div>
        <CardTitle className={cancelled ? "line-through" : undefined}>{event.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {event.location ? <p className="text-muted-foreground">{event.location}</p> : null}
        {event.description ? <p className="whitespace-pre-line">{event.description}</p> : null}
        <div className="flex flex-wrap gap-2">
          {!cancelled ? (
            <>
              <Button
                variant={event.my_rsvp === "going" ? "default" : "outline"}
                size="sm"
                className="min-h-11 md:min-h-8"
                aria-pressed={event.my_rsvp === "going"}
                disabled={pending}
                onClick={() => onRsvp("going")}
              >
                {t.going}
              </Button>
              <Button
                variant={event.my_rsvp === "not_going" ? "default" : "outline"}
                size="sm"
                className="min-h-11 md:min-h-8"
                aria-pressed={event.my_rsvp === "not_going"}
                disabled={pending}
                onClick={() => onRsvp("not_going")}
              >
                {t.notGoing}
              </Button>
            </>
          ) : null}
          <Button variant="ghost" size="sm" className="min-h-11 md:min-h-8" onClick={() => onIcs(event.id)}>
            <Download className="size-4" aria-hidden="true" />
            {t.ics}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
