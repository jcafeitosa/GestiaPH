import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Pin } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { intranetEs } from "@/locales/es-CO/intranet.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { fetchPostsPage, type PostKind } from "../api.ts";

const t = intranetEs.feed;
type Tab = "all" | PostKind;
const TABS: Tab[] = ["all", "news", "notice", "utility"];

export default function IntranetNovedadesPage() {
  const copropertyId = useActiveCopropertyId();
  const [tab, setTab] = useState<Tab>("all");
  const query = useInfiniteQuery({
    queryKey: ["intranet", copropertyId, "posts", tab],
    queryFn: ({ pageParam }) => fetchPostsPage({ kind: tab === "all" ? undefined : tab, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: copropertyId !== null,
  });
  const forbidden = query.error instanceof ApiError && query.error.status === 403;
  const posts = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <div role="tablist" aria-label={t.title} className="flex flex-wrap gap-2">
        {TABS.map((id) => (
          <Button
            key={id}
            role="tab"
            aria-selected={tab === id}
            variant={tab === id ? "default" : "outline"}
            size="sm"
            className="min-h-11 md:min-h-8"
            onClick={() => setTab(id)}
          >
            {t.tabs[id]}
          </Button>
        ))}
      </div>

      {forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : query.isError ? (
        <StateMessage variant="error" message={t.error} retryLabel={t.retry} onRetry={() => query.refetch()} />
      ) : query.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>
      ) : posts.length === 0 ? (
        <StateMessage variant="empty" message={t.empty} />
      ) : (
        <ul className="flex flex-col gap-4" aria-label={t.title}>
          {posts.map((post) => (
            <li key={post.id}>
              <Card className="rounded-xl">
                <CardHeader className="gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={post.kind === "notice" ? "warning" : "neutral"}>{intranetEs.kinds[post.kind]}</StatusBadge>
                    {post.pinned ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Pin className="size-3" aria-hidden="true" />
                        {t.pinned}
                      </span>
                    ) : null}
                    {post.published_at ? (
                      <span className="text-xs text-muted-foreground">
                        {t.publishedOn} {formatDateTime(post.published_at)}
                      </span>
                    ) : null}
                  </div>
                  <CardTitle>{post.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line text-sm">{post.body}</p>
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
