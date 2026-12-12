import { useState, type FormEvent } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { fetchProfessionalsPage, isMarketplaceUnavailable } from "../marketplace-api.ts";

const t = intranetEs.marketplace;

export default function IntranetProveedoresPage() {
  const copropertyId = useActiveCopropertyId();
  const [draft, setDraft] = useState({ category: "", area: "" });
  const [filters, setFilters] = useState({ category: "", area: "" });
  const query = useInfiniteQuery({
    queryKey: ["intranet", copropertyId, "vitrine", "professionals", filters],
    queryFn: ({ pageParam }) =>
      fetchProfessionalsPage(copropertyId as string, {
        categoryCode: filters.category.trim() || undefined,
        areaCode: filters.area.trim() || undefined,
        cursor: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null,
    retry: false,
  });
  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const unavailable = isMarketplaceUnavailable(query.error);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setFilters(draft);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <FormField id="vitrine-category" label={t.filters.category}>
          {(c) => <Input {...c} value={draft.category} maxLength={60} onChange={(e) => setDraft({ ...draft, category: e.target.value })} />}
        </FormField>
        <FormField id="vitrine-area" label={t.filters.area}>
          {(c) => <Input {...c} value={draft.area} maxLength={60} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />}
        </FormField>
        <Button type="submit" variant="outline" className="min-h-11 md:min-h-9">{t.filters.apply}</Button>
      </form>

      {forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : unavailable ? (
        <StateMessage variant="empty" message={t.unavailable} />
      ) : query.isError ? (
        <StateMessage variant="error" message={t.error} retryLabel={t.retry} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>
      ) : items.length === 0 ? (
        <StateMessage variant="empty" message={t.empty} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2" aria-label={t.title}>
          {items.map((p) => (
            <li key={p.profile_id}>
              <Card className="h-full rounded-xl">
                <CardHeader className="gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone="neutral">{p.category_code}</StatusBadge>
                    {p.area_code ? <span className="text-xs text-muted-foreground">{p.area_code}</span> : null}
                    {p.badge_code ? <StatusBadge tone="success">{p.badge_code}</StatusBadge> : null}
                  </div>
                  <CardTitle>{p.display_name}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-3 text-sm">
                  <p className="text-muted-foreground">
                    {p.aggregate_rating === null ? t.noRating : `${t.rating}: ${p.aggregate_rating.toFixed(1)} / 5`}
                    {" · "}
                    {p.review_count} {t.reviews} · {p.recommending_count} {t.recommending}
                  </p>
                  <div>
                    <Button asChild variant="outline" size="sm" className="min-h-11 md:min-h-8">
                      <Link to={`/residente/prestadores/${p.profile_id}`} state={{ displayName: p.display_name }}>
                        {t.open}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {query.hasNextPage ? (
        <div>
          <Button variant="outline" className="min-h-11 md:min-h-9" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
            {query.isFetchingNextPage ? t.morePending : t.more}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
