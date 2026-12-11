import { useRef, useState } from "react";
import { useInfiniteQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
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
import { NativeSelect, NativeSelectOption } from "@/ui/native-select";
import { fetchReviewsPage, sendContactRequest } from "../marketplace-api.ts";

const t = intranetEs.ficha;
type Channel = "contact" | "service";

function reviewsErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.status === 404) return t.notFound;
  if (err instanceof ApiError && err.status === 429) return t.rateLimited;
  return t.reviewsError;
}

export default function IntranetProveedorFichaPage() {
  const copropertyId = useActiveCopropertyId();
  const { profileId = "" } = useParams();
  const location = useLocation();
  const displayName = (location.state as { displayName?: string } | null)?.displayName ?? t.fallbackName;

  const reviews = useInfiniteQuery({
    queryKey: ["intranet", copropertyId, "vitrine", "reviews", profileId],
    queryFn: ({ pageParam }) => fetchReviewsPage(copropertyId as string, profileId, { cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null && profileId !== "",
    retry: false,
  });
  const items = reviews.data?.pages.flatMap((p) => p.items) ?? [];

  // One UUID per attempt: retries of the same request reuse it (server answers idempotently);
  // a new key is minted only after a success or when the user changes the channel.
  const [channel, setChannel] = useState<Channel>("contact");
  const keyRef = useRef<{ channel: Channel; key: string } | null>(null);
  const contact = useMutation({
    mutationFn: () => {
      if (keyRef.current === null || keyRef.current.channel !== channel) {
        keyRef.current = { channel, key: crypto.randomUUID() };
      }
      return sendContactRequest(copropertyId as string, profileId, { channel }, keyRef.current.key);
    },
    onSuccess: () => {
      keyRef.current = null;
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={displayName} description={t.reviewsTitle} />
      <div>
        <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-8">
          <Link to="/residente/prestadores">{t.back}</Link>
        </Button>
      </div>

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle>{t.contactTitle}</CardTitle>
          <p className="text-sm text-muted-foreground">{t.contactHint}</p>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (copropertyId !== null) contact.mutate();
            }}
          >
            <FormField id="contact-channel" label={t.channel}>
              {(c) => (
                <NativeSelect {...c} value={channel} onChange={(e) => { setChannel(e.target.value as Channel); contact.reset(); }}>
                  <NativeSelectOption value="contact">{t.channels.contact}</NativeSelectOption>
                  <NativeSelectOption value="service">{t.channels.service}</NativeSelectOption>
                </NativeSelect>
              )}
            </FormField>
            <div>
              <SubmitButton
                pending={contact.isPending}
                done={contact.isSuccess}
                pendingLabel={t.sending}
                doneLabel={t.sent}
                disabled={copropertyId === null}
                className="min-h-11 md:min-h-9"
              >
                {t.send}
              </SubmitButton>
            </div>
            {contact.isSuccess ? <p role="status" className="text-sm">{t.sentMessage}</p> : null}
            {contact.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {contact.error instanceof ApiError && contact.error.status === 409
                  ? t.conflict
                  : contact.error instanceof ApiError && contact.error.status === 429
                    ? t.rateLimited
                    : t.sendError}
              </p>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <section aria-labelledby="reviews-heading" className="flex flex-col gap-4">
        <h2 id="reviews-heading" className="text-lg font-semibold">{t.reviewsTitle}</h2>
        {reviews.isError ? (
          <StateMessage variant="error" message={reviewsErrorMessage(reviews.error)} />
        ) : reviews.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">{t.reviewsLoading}</p>
        ) : items.length === 0 ? (
          <StateMessage variant="empty" message={t.reviewsEmpty} />
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((r) => (
              <li key={r.id}>
                <Card className="rounded-xl">
                  <CardContent className="flex flex-col gap-1 pt-4 text-sm">
                    <p className="font-medium">{"★".repeat(r.rating)}<span className="sr-only"> {r.rating} / 5</span></p>
                    <p className="whitespace-pre-line">{r.body}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.verified} · {formatDateTime(r.created_at)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
        {reviews.hasNextPage ? (
          <div>
            <Button variant="outline" className="min-h-11 md:min-h-9" disabled={reviews.isFetchingNextPage} onClick={() => reviews.fetchNextPage()}>
              {reviews.isFetchingNextPage ? t.morePending : t.more}
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
