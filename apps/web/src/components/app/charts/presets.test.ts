import { describe, expect, test } from "bun:test";
import type { ChartTheme } from "./theme.ts";
import { barOptions, lineAreaOptions } from "./presets.ts";

const THEME = {
  palette: ["#111", "#222"],
  primary: "#111",
  success: "#0a0",
  border: "#ddd",
  mutedForeground: "#666",
  foreground: "#000",
  card: "#fff",
  fontFamily: "sans-serif",
} as unknown as ChartTheme;

type ValueAxisLike = { type?: string; min?: number; minInterval?: number };

describe("barOptions", () => {
  test("a horizontal count bar chart uses whole-number steps from zero when integer is set", () => {
    const option = barOptions(THEME, { categories: ["Queja"], values: [2], name: "PQRS", horizontal: true, integer: true });
    expect(option.xAxis as ValueAxisLike).toMatchObject({ type: "value", min: 0, minInterval: 1 });
  });

  test("without integer the value axis keeps its previous options", () => {
    const option = barOptions(THEME, { categories: ["Queja"], values: [2], name: "PQRS", horizontal: true });
    expect(option.xAxis as ValueAxisLike).not.toHaveProperty("minInterval");
    expect(option.xAxis as ValueAxisLike).not.toHaveProperty("min");
  });
});

describe("lineAreaOptions", () => {
  test("a count line chart uses whole-number steps from zero when integer is set", () => {
    const option = lineAreaOptions(THEME, {
      categories: ["Sem 1"],
      series: [{ name: "PQRS", values: [3] }],
      area: true,
      integer: true,
    });
    expect(option.yAxis as ValueAxisLike).toMatchObject({ type: "value", min: 0, minInterval: 1 });
  });
});
