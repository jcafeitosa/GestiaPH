import { describe, expect, test } from "bun:test";
import { parseOncallInput, parseOncallPatch } from "./validate.ts";

const valid = { fullName: " Ana Pérez ", phone: "+57 300 123 4567", schedule: "Lun-Vie 18:00-08:00", escalationOrder: 1 };

describe("oncall validation (M52-14)", () => {
  test("accepts a complete contact and trims the name", () => {
    expect(parseOncallInput(valid)).toEqual({ ...valid, fullName: "Ana Pérez" });
  });

  test("rejects missing or blank required fields", () => {
    expect(parseOncallInput({ ...valid, fullName: "   " })).toBeNull();
    expect(parseOncallInput({ ...valid, schedule: undefined })).toBeNull();
  });

  test("rejects order outside 1..10 and non-integers", () => {
    expect(parseOncallInput({ ...valid, escalationOrder: 0 })).toBeNull();
    expect(parseOncallInput({ ...valid, escalationOrder: 11 })).toBeNull();
    expect(parseOncallInput({ ...valid, escalationOrder: 1.5 })).toBeNull();
    expect(parseOncallInput({ ...valid, escalationOrder: "1" })).toBeNull();
  });

  test("rejects phones with letters or markup", () => {
    expect(parseOncallInput({ ...valid, phone: "300-ABC-1234" })).toBeNull();
    expect(parseOncallInput({ ...valid, phone: "<script>1234</script>" })).toBeNull();
  });

  test("rejects names over 200 characters", () => {
    expect(parseOncallInput({ ...valid, fullName: "a".repeat(201) })).toBeNull();
  });

  test("patch needs at least one valid field and rejects empty input", () => {
    expect(parseOncallPatch({})).toBeNull();
    expect(parseOncallPatch({ escalationOrder: 3 })).toEqual({ escalationOrder: 3 });
    expect(parseOncallPatch({ phone: "abc" })).toBeNull();
    expect(parseOncallPatch({ fullName: "" })).toBeNull();
  });
});
