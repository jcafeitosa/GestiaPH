import { useEffect, useRef, useState } from "react";
import type { ECharts } from "echarts/core";
import { StateMessage } from "@/components/app/StateMessage";
import { esCO } from "@/locales/es-CO";
import type { ChartOption } from "./presets";
import { readChartTheme, type ChartTheme } from "./theme";

/** Data table for screen readers and copy-paste. Rendered next to the chart, not inside it. */
export type ChartTable = {
  caption: string;
  headers: readonly string[];
  rows: (string | number)[][];
};

export type EChartProps = {
  /** Builds the option from the current theme. Memoize with useCallback so the chart is not rebuilt each render. */
  option: (theme: ChartTheme) => ChartOption;
  "aria-label": string;
  table?: ChartTable;
  height?: number;
  className?: string;
};

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/** ECharts chart that loads its runtime lazily, follows the light/dark theme and resizes with its container. */
export function EChart({ option, table, height = 280, className, "aria-label": ariaLabel }: EChartProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [chart, setChart] = useState<ECharts | null>(null);
  const [failed, setFailed] = useState(false);
  const [appearanceVersion, setAppearanceVersion] = useState(0);

  // Create the instance once the runtime chunk loads; dispose and stop observing on unmount.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let instance: ECharts | undefined;
    let observer: ResizeObserver | undefined;
    import("./echarts-runtime")
      .then(({ initChart }) => {
        if (cancelled) return;
        instance = initChart(host);
        observer = new ResizeObserver(() => instance?.resize());
        observer.observe(host);
        setChart(instance);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      observer?.disconnect();
      instance?.dispose();
      setChart(null);
    };
  }, []);

  // Re-apply colors on light/dark switch and motion preference change.
  useEffect(() => {
    const bump = () => setAppearanceVersion((version) => version + 1);
    const themeObserver = new MutationObserver(bump);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const motion = window.matchMedia(REDUCED_MOTION);
    motion.addEventListener("change", bump);
    return () => {
      themeObserver.disconnect();
      motion.removeEventListener("change", bump);
    };
  }, []);

  useEffect(() => {
    if (!chart) return;
    const reduced = window.matchMedia(REDUCED_MOTION).matches;
    chart.setOption({ ...option(readChartTheme()), animation: !reduced }, { notMerge: true });
  }, [chart, option, appearanceVersion]);

  return (
    <div className={className}>
      {failed ? (
        <StateMessage variant="error" message={esCO.common.loadError} />
      ) : (
        <div ref={hostRef} role="img" aria-label={ariaLabel} style={{ height }} className="w-full" />
      )}
      {table && (
        <table className="sr-only">
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.headers.map((header) => (
                <th key={header} scope="col">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
