/** Chart colors read from the app's CSS tokens, so charts follow light and dark themes. */
export type ChartTheme = {
  foreground: string;
  mutedForeground: string;
  muted: string;
  border: string;
  card: string;
  primary: string;
  /** Series colors in order: primary first, then status tones. */
  palette: string[];
  fontFamily: string;
  success: string;
  warning: string;
  danger: string;
  neutral: string;
};

/** Reads theme colors from CSS custom properties. Call again after a theme switch. */
export function readChartTheme(): ChartTheme {
  const root = getComputedStyle(document.documentElement);
  const token = (name: string) => root.getPropertyValue(name).trim();
  const primary = token("--primary");
  const success = token("--status-success");
  const warning = token("--status-warning");
  const danger = token("--status-danger");
  const neutral = token("--status-neutral");
  return {
    foreground: token("--foreground"),
    mutedForeground: token("--muted-foreground"),
    muted: token("--muted"),
    border: token("--border"),
    card: token("--card"),
    primary,
    success,
    warning,
    danger,
    neutral,
    palette: [primary, success, warning, danger, neutral],
    fontFamily: getComputedStyle(document.body).fontFamily,
  };
}
