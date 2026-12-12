import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/ui/chart.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select.tsx";
import { ToggleGroup, ToggleGroupItem } from "@/ui/toggle-group.tsx";

export type DailyPoint = { date: string; value: number };

export type TimeRangeKey = "90d" | "30d" | "7d";

export type ChartAreaLabels = {
  seriesLabel: string;
  ranges: Record<TimeRangeKey, string>;
  rangeAria: string;
};

const RANGE_DAYS: Record<TimeRangeKey, number> = { "90d": 90, "30d": 30, "7d": 7 };
const RANGE_ORDER: readonly TimeRangeKey[] = ["90d", "30d", "7d"];

function formatDay(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("es-CO", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Keeps the points inside the selected window, ending at the most recent point. */
export function filterRange(points: readonly DailyPoint[], range: TimeRangeKey): DailyPoint[] {
  const last = points[points.length - 1];
  if (!last) return [];
  const end = new Date(`${last.date}T00:00:00Z`).getTime();
  const start = end - (RANGE_DAYS[range] - 1) * 24 * 60 * 60 * 1000;
  return points.filter((point) => new Date(`${point.date}T00:00:00Z`).getTime() >= start);
}

/**
 * Area chart with a time-range switch, in the shadcn dashboard-01 interactive layout.
 * `countSeries` is for whole-number counts: the curve is monotone, so it never dips below the
 * zero baseline between points, and the visible value axis starts at 0 with whole-number steps.
 */
export function ChartAreaInteractive({
  title,
  description,
  points,
  labels,
  countSeries = false,
}: {
  title: string;
  description: string;
  points: readonly DailyPoint[];
  labels: ChartAreaLabels;
  countSeries?: boolean;
}) {
  const [range, setRange] = useState<TimeRangeKey>("90d");
  const data = useMemo(() => filterRange(points, range), [points, range]);

  const chartConfig = {
    value: { label: labels.seriesLabel, color: "var(--primary)" },
  } satisfies ChartConfig;

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={range}
            onValueChange={(value) => value && setRange(value as TimeRangeKey)}
            variant="outline"
            aria-label={labels.rangeAria}
            className="hidden @[767px]/card:flex"
          >
            {RANGE_ORDER.map((key) => (
              <ToggleGroupItem key={key} value={key}>
                {labels.ranges[key]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Select value={range} onValueChange={(value) => setRange(value as TimeRangeKey)}>
            <SelectTrigger className="flex w-40 @[767px]/card:hidden" size="sm" aria-label={labels.rangeAria}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGE_ORDER.map((key) => (
                <SelectItem key={key} value={key}>
                  {labels.ranges[key]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="fillValue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-value)" stopOpacity={1.0} />
                <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.1} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value: string) => formatDay(value)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => formatDay(String(value))}
                  indicator="dot"
                />
              }
            />
            {countSeries ? (
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={32}
                allowDecimals={false}
                domain={[0, "auto"]}
              />
            ) : null}
            <Area
              dataKey="value"
              type={countSeries ? "monotoneX" : "natural"}
              fill="url(#fillValue)"
              stroke="var(--color-value)"
              stackId="a"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
