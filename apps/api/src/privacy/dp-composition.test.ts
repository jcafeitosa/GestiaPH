// Composição de privacidade diferencial do M66 (RF-178 / #450): pura, sem banco.
import { describe, expect, test } from "bun:test";
import { createDpTracker, type DpTracker } from "./dp-composition.ts";

const clock = { now: () => new Date("2026-12-14T10:00:00Z") };

function tracker(): DpTracker {
  return createDpTracker(clock);
}

describe("composição de privacidade diferencial M66 (ε=1 por dia)", () => {
  test("consumo dentro do orçamento diário é aceito e reduz o restante", () => {
    const t = tracker();
    expect(t.consume("m66:zona:1", 0.4)).toMatchObject({ ok: true, consumed: 0.4, remaining: 0.6 });
    expect(t.remaining("m66:zona:1")).toBe(0.6);
  });

  test("consumo que excede o orçamento diário é recusado, nada é consumido", () => {
    const t = tracker();
    t.consume("m66:zona:1", 0.5);
    const r = t.consume("m66:zona:1", 0.6);
    expect(r.ok).toBe(false);
    expect(r.consumed).toBe(0.5);
    expect(r.remaining).toBe(0.5);
  });

  test("o orçamento é redefinido a cada dia (ε=1 por dia)", () => {
    const t = tracker();
    t.consume("m66:zona:1", 1, "2026-12-14");
    expect(t.consume("m66:zona:1", 0.1, "2026-12-14").ok).toBe(false);
    // novo dia: novo orçamento
    expect(t.consume("m66:zona:1", 1, "2026-12-15").ok).toBe(true);
    expect(t.remaining("m66:zona:1", "2026-12-15")).toBe(0);
  });

  test("contextos são isolados", () => {
    const t = tracker();
    t.consume("m66:zona:1", 1, "2026-12-14");
    expect(t.consume("m66:zona:2", 1, "2026-12-14").ok).toBe(true);
  });

  test("a composição entre dias é acumulada (totalConsumed cresce, não é limitada)", () => {
    const t = tracker();
    t.consume("m66:zona:1", 1, "2026-12-14");
    t.consume("m66:zona:1", 1, "2026-12-15");
    t.consume("m66:zona:1", 1, "2026-12-16");
    expect(t.totalConsumed("m66:zona:1")).toBe(3);
    expect(t.snapshot("m66:zona:1").totalConsumed).toBe(3);
  });

  test("snapshot lista os dias com orçamento e restante", () => {
    const t = tracker();
    t.consume("m66:zona:1", 0.3, "2026-12-14");
    const snap = t.snapshot("m66:zona:1");
    expect(snap.days).toHaveLength(1);
    expect(snap.days[0]).toMatchObject({ day: "2026-12-14", consumed: 0.3, budget: 1, remaining: 0.7 });
    expect(snap.withinDailyBudget("2026-12-14")).toBe(true);
    expect(snap.withinDailyBudget("2026-12-15")).toBe(true);
  });

  test("contexto sem consumo tem totalConsumed zero", () => {
    const t = tracker();
    expect(t.totalConsumed("m66:zona:nenhum")).toBe(0);
  });
});
