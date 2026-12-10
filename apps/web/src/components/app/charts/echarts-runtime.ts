// Loaded only through dynamic import() from EChart, so ECharts ships as its own chunk.
import { init, use, type ECharts } from "echarts/core";
import { BarChart, GaugeChart, HeatmapChart, LineChart, PieChart } from "echarts/charts";
import {
  CalendarComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
  VisualMapContinuousComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { LabelLayout } from "echarts/features";

use([
  BarChart,
  LineChart,
  PieChart,
  HeatmapChart,
  GaugeChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  CalendarComponent,
  VisualMapComponent,
  VisualMapContinuousComponent,
  CanvasRenderer,
  LabelLayout,
]);

export function initChart(host: HTMLElement): ECharts {
  return init(host);
}
