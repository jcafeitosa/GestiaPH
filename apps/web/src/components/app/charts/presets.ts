import type { ComposeOption } from "echarts/core";
import type {
  BarSeriesOption,
  GaugeSeriesOption,
  HeatmapSeriesOption,
  LineSeriesOption,
  PieSeriesOption,
} from "echarts/charts";
import type {
  CalendarComponentOption,
  GridComponentOption,
  LegendComponentOption,
  TooltipComponentOption,
  VisualMapComponentOption,
} from "echarts/components";
import type { ChartTheme } from "./theme";

export type ChartOption = ComposeOption<
  | BarSeriesOption
  | LineSeriesOption
  | PieSeriesOption
  | HeatmapSeriesOption
  | GaugeSeriesOption
  | GridComponentOption
  | LegendComponentOption
  | TooltipComponentOption
  | CalendarComponentOption
  | VisualMapComponentOption
>;

export type ValueFormat = "number" | "currency" | "percent";

const formatters: Record<ValueFormat, Intl.NumberFormat> = {
  number: new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }),
  currency: new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }),
  percent: new Intl.NumberFormat("es-CO", { style: "percent", maximumFractionDigits: 1 }),
};

/** Formats a value for axes, tooltips and labels. Percent expects a fraction (0.25 = 25 %). */
export function formatValue(value: number, format: ValueFormat = "number"): string {
  return formatters[format].format(value);
}

const dayLabelFormatter = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });

/** Short label for an AAAA-MM-DD bucket key. Keys are Bogotá calendar days, so they are formatted in UTC without shifting. */
export function formatDayKey(key: string): string {
  return dayLabelFormatter.format(new Date(`${key}T00:00:00Z`));
}

const GRID = { left: 8, right: 16, top: 24, bottom: 8, containLabel: true } as const;

function textStyle(theme: ChartTheme) {
  return { color: theme.mutedForeground, fontFamily: theme.fontFamily, fontSize: 12 };
}

function tooltip(theme: ChartTheme, format: ValueFormat, trigger: "axis" | "item" = "axis"): TooltipComponentOption {
  return {
    trigger,
    backgroundColor: theme.card,
    borderColor: theme.border,
    textStyle: { color: theme.foreground, fontFamily: theme.fontFamily, fontSize: 12 },
    valueFormatter: (value) => formatValue(Number(value), format),
  };
}

function categoryAxis(theme: ChartTheme, data: string[], inverse = false) {
  return {
    type: "category" as const,
    data,
    inverse,
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { show: false },
    axisLabel: textStyle(theme),
  };
}

// Count axes start at zero and step by whole units, so a count never reads as "0,5 PQRS".
function valueAxis(theme: ChartTheme, format: ValueFormat, integer = false) {
  return {
    type: "value" as const,
    ...(integer ? { min: 0, minInterval: 1 } : {}),
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: theme.border } },
    axisLabel: { ...textStyle(theme), formatter: (value: number | string) => formatValue(Number(value), format) },
  };
}

function legend(theme: ChartTheme, show: boolean): LegendComponentOption {
  return { show, top: 0, textStyle: textStyle(theme) };
}

export type SeriesInput = { name: string; values: number[] };

export type BarOptionsInput = {
  categories: string[];
  values: number[];
  name: string;
  horizontal?: boolean;
  format?: ValueFormat;
  /** Whole-number counts: value axis starts at 0 and steps by 1. */
  integer?: boolean;
};

export function barOptions(
  theme: ChartTheme,
  { categories, values, name, horizontal = false, format = "number", integer = false }: BarOptionsInput,
): ChartOption {
  return {
    color: theme.palette,
    tooltip: tooltip(theme, format),
    grid: GRID,
    xAxis: horizontal ? valueAxis(theme, format, integer) : categoryAxis(theme, categories),
    yAxis: horizontal ? categoryAxis(theme, categories, true) : valueAxis(theme, format, integer),
    series: [
      {
        type: "bar",
        name,
        data: values,
        barMaxWidth: 36,
        itemStyle: { color: theme.primary, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
      },
    ],
  };
}

export type StackedBarInput = { categories: string[]; series: SeriesInput[]; format?: ValueFormat };

export function stackedBarOptions(
  theme: ChartTheme,
  { categories, series, format = "number" }: StackedBarInput,
): ChartOption {
  return {
    color: theme.palette,
    tooltip: tooltip(theme, format),
    legend: legend(theme, true),
    grid: { ...GRID, top: 40 },
    xAxis: categoryAxis(theme, categories),
    yAxis: valueAxis(theme, format),
    series: series.map((s) => ({
      type: "bar" as const,
      name: s.name,
      data: s.values,
      stack: "total",
      barMaxWidth: 36,
      emphasis: { focus: "series" as const },
    })),
  };
}

export type LineAreaInput = {
  categories: string[];
  series: SeriesInput[];
  area?: boolean;
  format?: ValueFormat;
  /** Whole-number counts: value axis starts at 0 and steps by 1. */
  integer?: boolean;
};

export function lineAreaOptions(
  theme: ChartTheme,
  { categories, series, area = false, format = "number", integer = false }: LineAreaInput,
): ChartOption {
  const multi = series.length > 1;
  return {
    color: theme.palette,
    tooltip: tooltip(theme, format),
    legend: legend(theme, multi),
    grid: { ...GRID, top: multi ? 40 : 24 },
    xAxis: categoryAxis(theme, categories),
    yAxis: valueAxis(theme, format, integer),
    series: series.map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.values,
      smooth: false,
      symbol: "circle",
      symbolSize: 6,
      showSymbol: false,
      lineStyle: { width: 2 },
      areaStyle: area ? { opacity: 0.12 } : undefined,
    })),
  };
}

export type DonutInput = { data: { name: string; value: number }[]; format?: ValueFormat };

export function donutOptions(theme: ChartTheme, { data, format = "number" }: DonutInput): ChartOption {
  return {
    color: theme.palette,
    tooltip: tooltip(theme, format, "item"),
    legend: { bottom: 0, type: "scroll", textStyle: textStyle(theme) },
    series: [
      {
        type: "pie",
        radius: ["58%", "80%"],
        center: ["50%", "45%"],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        emphasis: { label: { show: true, fontWeight: 600, color: theme.foreground } },
        itemStyle: { borderColor: theme.card, borderWidth: 2, borderRadius: 4 },
        data,
      },
    ],
  };
}

export type CalendarHeatmapInput = {
  /** First and last day of the range, AAAA-MM-DD. */
  start: string;
  end: string;
  /** [AAAA-MM-DD, value] pairs. */
  data: [string, number][];
  format?: ValueFormat;
};

export function calendarHeatmapOptions(
  theme: ChartTheme,
  { start, end, data, format = "number" }: CalendarHeatmapInput,
): ChartOption {
  let max = 1;
  for (const [, value] of data) if (value > max) max = value;
  return {
    tooltip: tooltip(theme, format, "item"),
    visualMap: {
      type: "continuous",
      min: 0,
      max,
      orient: "horizontal",
      left: "center",
      bottom: 0,
      calculable: false,
      inRange: { color: [theme.card, theme.primary] },
      textStyle: textStyle(theme),
    },
    calendar: {
      range: [start, end],
      cellSize: ["auto", 16],
      top: 48,
      left: 40,
      right: 16,
      itemStyle: { color: theme.muted, borderColor: theme.card, borderWidth: 2 },
      splitLine: { show: false },
      dayLabel: { firstDay: 1, color: theme.mutedForeground },
      monthLabel: { color: theme.mutedForeground },
      yearLabel: { show: false },
    },
    series: [{ type: "heatmap", coordinateSystem: "calendar", data }],
  };
}

export type GaugeInput = { value: number; max: number; name: string; format?: ValueFormat };

/** Half-circle progress gauge. `value` is shown formatted; the arc is value / max. */
export function gaugeOptions(theme: ChartTheme, { value, max, name, format = "number" }: GaugeInput): ChartOption {
  return {
    series: [
      {
        type: "gauge",
        min: 0,
        max,
        startAngle: 200,
        endAngle: -20,
        progress: { show: true, width: 14, itemStyle: { color: theme.primary } },
        axisLine: { lineStyle: { width: 14, color: [[1, theme.border]] } },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        anchor: { show: false },
        title: { offsetCenter: [0, "70%"], fontSize: 13, color: theme.mutedForeground },
        detail: {
          offsetCenter: [0, "20%"],
          fontSize: 24,
          fontWeight: 600,
          color: theme.foreground,
          formatter: (v: number) => formatValue(v, format),
        },
        data: [{ value, name }],
      },
    ],
  };
}
