// Pure logic with a simulated clock: every timestamp is passed in, so no real timers or sleeps are involved.
import { describe, expect, test } from "bun:test";
import { KeyboardWedgeBuffer } from "./keyboard-wedge.ts";

/** Types `text` with a fixed gap between keys, starting at `start`. Returns the timestamp of the last key. */
function type(buffer: KeyboardWedgeBuffer, text: string, start: number, gapMs: number): { last: number; out: string[] } {
  const out: string[] = [];
  let t = start;
  for (const ch of text) {
    const result = buffer.push(ch, t);
    if (result !== null) out.push(result);
    t += gapMs;
  }
  return { last: t - gapMs, out };
}

const SCAN = "A".repeat(60);

describe("KeyboardWedgeBuffer: scanner bursts", () => {
  test("a fast burst closed by Enter is returned as one string", () => {
    const buffer = new KeyboardWedgeBuffer();
    const { last, out } = type(buffer, SCAN, 0, 8);
    expect(out).toEqual([]);
    expect(buffer.push("Enter", last + 8)).toBe(SCAN);
  });

  test("the buffer is empty again after a scan, so a second scan works on its own", () => {
    const buffer = new KeyboardWedgeBuffer();
    const first = type(buffer, SCAN, 0, 8);
    expect(buffer.push("Enter", first.last + 8)).toBe(SCAN);
    const second = type(buffer, "B".repeat(45), 10_000, 8);
    expect(buffer.push("Enter", second.last + 8)).toBe("B".repeat(45));
  });

  test("a burst shorter than the minimum length is not a scan", () => {
    const buffer = new KeyboardWedgeBuffer();
    const { last } = type(buffer, "ABCDE", 0, 8);
    expect(buffer.push("Enter", last + 8)).toBeNull();
  });

  test("Shift and other named keys inside a burst do not break it", () => {
    const buffer = new KeyboardWedgeBuffer();
    let t = 0;
    for (const ch of SCAN) {
      buffer.push("Shift", t);
      t += 4;
      buffer.push(ch, t);
      t += 4;
    }
    expect(buffer.push("Enter", t + 4)).toBe(SCAN);
  });

  test("Enter that arrives after a long pause does not close a scan", () => {
    const buffer = new KeyboardWedgeBuffer();
    const { last } = type(buffer, SCAN, 0, 8);
    expect(buffer.push("Enter", last + 2_000)).toBeNull();
  });

  test("a burst longer than the maximum length is discarded, never emitted truncated", () => {
    const buffer = new KeyboardWedgeBuffer({ maxLength: 100 });
    const { last } = type(buffer, "C".repeat(150), 0, 8);
    expect(buffer.push("Enter", last + 8)).toBeNull();
  });

  test("after an overflow, the next scan after a pause is read normally", () => {
    const buffer = new KeyboardWedgeBuffer({ maxLength: 100 });
    const flood = type(buffer, "C".repeat(150), 0, 8);
    const next = type(buffer, SCAN, flood.last + 1_000, 8);
    expect(buffer.push("Enter", next.last + 8)).toBe(SCAN);
  });
});

describe("KeyboardWedgeBuffer: human typing", () => {
  test("slow typing followed by Enter is not a scan", () => {
    const buffer = new KeyboardWedgeBuffer();
    const { last } = type(buffer, "Juan Perez Gomez", 0, 180);
    expect(buffer.push("Enter", last + 180)).toBeNull();
  });

  test("a human pause splits the text: only the fast tail after the pause can be a scan", () => {
    const buffer = new KeyboardWedgeBuffer();
    const human = type(buffer, "Visitante: ", 0, 200);
    // Fast run after a long pause: this is the scanner.
    const scanStart = human.last + 1_000;
    const scan = type(buffer, SCAN, scanStart, 8);
    expect(buffer.push("Enter", scan.last + 8)).toBe(SCAN);
  });

  test("a fast run of typed text that is then followed by a long pause before Enter is not a scan", () => {
    const buffer = new KeyboardWedgeBuffer();
    const { last } = type(buffer, SCAN, 0, 8);
    expect(buffer.push("Enter", last + 500)).toBeNull();
  });

  test("the gap threshold is configurable", () => {
    const strict = new KeyboardWedgeBuffer({ maxInterKeyMs: 10 });
    const { last } = type(strict, SCAN, 0, 20);
    expect(strict.push("Enter", last + 5)).toBeNull();
    const lax = new KeyboardWedgeBuffer({ maxInterKeyMs: 30 });
    const { last: lastLax } = type(lax, SCAN, 0, 20);
    expect(lax.push("Enter", lastLax + 20)).toBe(SCAN);
  });
});
