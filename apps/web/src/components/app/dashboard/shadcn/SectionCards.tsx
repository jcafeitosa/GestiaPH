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
  loading?: boolean;
};

/**
 * One KPI card in the shadcn dashboard-01 layout: a description, a large tabular value and an
 * optional badge in the header. The value is formatted by the caller. Place it in a grid.
 */
export function SectionCard({ label, value, badge, hint, loading }: SectionCardItem) {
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
      {hint && !loading && (
        <CardContent>
          <p className="text-xs text-muted-foreground">{hint}</p>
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
