// RN-7 blackout port (US-6 / T-11): the in-memory adapter scopes by coproperty and area,
// drops expired windows, and feeds checkBlackout exactly the windows the store then enforces.
// The Drizzle adapter (migration 0126) is the production source; these tests pin the port
// contract of the injectable fake, and reservation-blackout-db.test.ts covers the storage.
import { describe, expect, test } from "bun:test";
import { InMemoryReservationBlackouts } from "./reservation-blackouts.ts";
import { checkBlackout } from "./reservation-policy.ts";

const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const H = 60 * 60 * 1000;
const now = new Date("2026-12-10T12:00:00Z");
const at = (ms: number) => new Date(now.getTime() + ms);

describe("in-memory blackout source", () => {
  test("empty by default: nothing blocks", async () => {
    const source = new InMemoryReservationBlackouts();
    await expect(source.listForArea(CO_A, "area-bbq", now)).resolves.toEqual([]);
  });

  test("windows are scoped by coproperty and by area", async () => {
    const source = new InMemoryReservationBlackouts();
    source.add(CO_A, { areaId: "area-bbq", startsAt: at(2 * H), endsAt: at(3 * H), source: "admin" });
    await expect(source.listForArea(CO_A, "area-bbq", now)).resolves.toHaveLength(1);
    await expect(source.listForArea(CO_B, "area-bbq", now)).resolves.toEqual([]);
    await expect(source.listForArea(CO_A, "area-salon", now)).resolves.toEqual([]);
  });

  test("a window that already ended never blocks again", async () => {
    const source = new InMemoryReservationBlackouts();
    source.add(CO_A, { areaId: "area-bbq", startsAt: at(-3 * H), endsAt: at(-H) });
    await expect(source.listForArea(CO_A, "area-bbq", now)).resolves.toEqual([]);
  });

  test("port windows drive checkBlackout: overlap blocked, adjacent allowed", async () => {
    const source = new InMemoryReservationBlackouts();
    source.add(CO_A, { areaId: "area-bbq", startsAt: at(2 * H), endsAt: at(3 * H) });
    const windows = await source.listForArea(CO_A, "area-bbq", now);
    expect(checkBlackout({ startsAt: at(H), endsAt: at(2.5 * H) }, windows)).toEqual({ ok: false, code: "blackout" });
    expect(checkBlackout({ startsAt: at(3 * H), endsAt: at(4 * H) }, windows)).toEqual({ ok: true });
  });

  test("open M11 work orders seed blackouts for their area only (D-12 seam)", async () => {
    const source = new InMemoryReservationBlackouts();
    source.addWorkOrderBlackouts(
      CO_A,
      [
        { status: "todo", areaId: "area-bbq", startsAt: at(24 * H), endsAt: at(27 * H) },
        { status: "done", areaId: "area-bbq", startsAt: at(48 * H), endsAt: at(50 * H) },
        { status: "todo", areaId: "area-salon", startsAt: at(24 * H), endsAt: at(27 * H) },
      ],
      "area-bbq",
      now,
    );
    const windows = await source.listForArea(CO_A, "area-bbq", now);
    expect(windows).toEqual([{ startsAt: at(24 * H), endsAt: at(27 * H), areaId: "area-bbq", source: "work_order" }]);
  });
});
