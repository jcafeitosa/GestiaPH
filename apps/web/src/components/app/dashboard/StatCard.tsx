import { formatValue } from "@/components/app/charts/presets";
import { toneClass, type Tone } from "@/lib/status-tones";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/ui/card";
import { Skeleton } from "@/ui/skeleton";

export type StatCardProps = {
  label: string;
  /** Already formatted for display, e.g. formatValue(12345, "currency"). */
  value: string;
  hint?: string;
  /** Delta is shown only when both values are real. Skipped when `previous` is 0 (no base to compare). */
  comparison?: { current: number; previous: number };
  /** Text after the delta, e.g. "vs. mes anterior". Required with `comparison`. */
  comparisonLabel?: string;
  /** True when a decrease is good (e.g. overdue cases). Colors the delta accordingly. */
  invert?: boolean;
  /** Recent values drawn as a sparkline. Needs at least two points. */
  trend?: number[];
  loading?: boolean;
  className?: string;
};

const sparkClass: Record<Tone, string> = {
  success: "text-status-success",
  warning: "text-status-warning",
  danger: "text-status-danger",
  info: "text-status-info",
  neutral: "text-status-neutral",
};

function Sparkline({ values, tone }: { values: number[]; tone: Tone }) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = 100 / (values.length - 1);
  const points = values.map((v, i) => `${(i * step).toFixed(2)},${(30 - ((v - min) / span) * 28).toFixed(2)}`).join(" ");
  return (
    <svg aria-hidden="true" viewBox="0 0 100 32" preserveAspectRatio="none" className={cn("h-8 w-24 shrink-0", sparkClass[tone])}>
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** KPI card with an optional real period-over-period delta and sparkline. Not a chart; no ECharts. */
export function StatCard({
  label,
  value,
  hint,
  comparison,
  comparisonLabel,
  invert = false,
  trend,
  loading = false,
  className,
}: StatCardProps) {
  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="flex flex-col gap-2" aria-busy="true">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-32" />
        </CardContent>
      </Card>
    );
  }

  const change =
    comparison && comparison.previous !== 0
      ? (comparison.current - comparison.previous) / Math.abs(comparison.previous)
      : undefined;
  const tone: Tone = change === undefined || change === 0 ? "neutral" : change > 0 !== invert ? "success" : "danger";
  const sign = change !== undefined && change > 0 ? "+" : "";

  return (
    <Card className={className}>
      <CardContent className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value}</p>
          {change !== undefined && comparisonLabel && (
            <p className="mt-2 flex flex-wrap items-center gap-1 text-xs">
              <span className={cn("rounded-md px-1.5 py-0.5 font-medium tabular-nums", toneClass[tone])}>
                {sign}
                {formatValue(change, "percent")}
              </span>
              <span className="text-muted-foreground">{comparisonLabel}</span>
            </p>
          )}
          {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {trend && trend.length > 1 && <Sparkline values={trend} tone={tone === "neutral" ? "info" : tone} />}
      </CardContent>
    </Card>
  );
}
