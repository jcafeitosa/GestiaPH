import { TrendingDown, TrendingUp } from "lucide-react";
import { toneClass, type Tone } from "@/lib/status-tones";
import { cn } from "@/lib/utils";
import { Badge } from "@/ui/badge.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";

export type SectionCardItem = {
  label: string;
  value: string;
  /** Short context shown as a badge, e.g. "Requiere atención". */
  badge?: string;
  /** Short explanation shown under the value, e.g. what the number counts. */
  hint?: string;
  /** Month-over-month or week-over-week change. Shown as a trend badge when previous is not 0. */
  comparison?: { current: number; previous: number };
  /** Text after the trend badge, e.g. "vs. semana anterior". Required with `comparison`. */
  comparisonLabel?: string;
  /** When true, a rise is shown as a bad change (e.g. incidents). */
  invert?: boolean;
  loading?: boolean;
};

/**
 * One KPI card in the shadcn dashboard-01 layout: a description, a large tabular value and an
 * optional badge in the header. The value is formatted by the caller. Place it in a grid.
 */
export function SectionCard({
  label,
  value,
  badge,
  hint,
  comparison,
  comparisonLabel,
  invert = false,
  loading,
}: SectionCardItem) {
  const change =
    comparison && comparison.previous !== 0
      ? (comparison.current - comparison.previous) / Math.abs(comparison.previous)
      : undefined;
  const up = change !== undefined && change > 0;
  const good = change !== undefined && change !== 0 && up !== invert;
  const Trend = up ? TrendingUp : TrendingDown;
  const showTrend = change !== undefined && comparisonLabel !== undefined && !loading;
  const tone: Tone = change === undefined || change === 0 ? "neutral" : good ? "success" : "danger";
  const trendLabel = change === undefined ? "" : `${up ? "+" : ""}${Math.round(change * 100)}%`;

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
          {loading ? <Skeleton className="h-8 w-16" /> : value}
        </CardTitle>
        {badge && !loading && (
          <div className="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
            <Badge variant="outline">{badge}</Badge>
          </div>
        )}
      </CardHeader>
      {(showTrend || (hint && !loading)) && (
        <CardContent className="flex flex-col gap-2 text-xs">
          {showTrend && (
            <p className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn("border-transparent", toneClass[tone])}>
                <Trend aria-hidden="true" />
                {trendLabel}
              </Badge>
              <span className="text-muted-foreground">{comparisonLabel}</span>
            </p>
          )}
          {hint && !loading && <p className="text-muted-foreground">{hint}</p>}
        </CardContent>
      )}
    </Card>
  );
}

export function SectionCards({ items }: { items: readonly SectionCardItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <SectionCard key={item.label} {...item} />
      ))}
    </div>
  );
}
