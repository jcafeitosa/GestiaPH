// M43 opening gate (condition B): the flags that decide whether real opening and the daily integrity job are enabled,
// and the production cross-check that never opens without the job host. Pure: no database, no env at import time.
import { describe, expect, test } from "bun:test";
import {
  OPENING_DISABLED,
  assertOpeningGate,
  openingDisabledResponse,
  vendorBidIntegrityJobEnabled,
  vendorBidOpeningEnabled,
} from "./opening-gate.ts";

describe("opening gate defaults", () => {
  test("production is closed unless VENDOR_BID_OPENING_ENABLED=1", () => {
    expect(vendorBidOpeningEnabled({}, "production")).toBe(false);
    expect(vendorBidOpeningEnabled({ VENDOR_BID_OPENING_ENABLED: "0" }, "production")).toBe(false);
    expect(vendorBidOpeningEnabled({ VENDOR_BID_OPENING_ENABLED: "1" }, "production")).toBe(true);
  });

  test("development and test keep opening available unless explicitly disabled", () => {
    expect(vendorBidOpeningEnabled({}, "development")).toBe(true);
    expect(vendorBidOpeningEnabled({}, "test")).toBe(true);
    expect(vendorBidOpeningEnabled({ VENDOR_BID_OPENING_ENABLED: "0" }, "test")).toBe(false);
  });

  test("the integrity job host is opt-in everywhere", () => {
    expect(vendorBidIntegrityJobEnabled({})).toBe(false);
    expect(vendorBidIntegrityJobEnabled({ VENDOR_BID_INTEGRITY_JOB_ENABLED: "0" })).toBe(false);
    expect(vendorBidIntegrityJobEnabled({ VENDOR_BID_INTEGRITY_JOB_ENABLED: "1" })).toBe(true);
  });
});

describe("the route answer", () => {
  test("closed: 503 with the public error contract; open: null (the handler runs)", async () => {
    const closed = openingDisabledResponse(false);
    expect(closed?.status).toBe(503);
    expect(await closed?.json()).toEqual(OPENING_DISABLED);
    expect(openingDisabledResponse(true)).toBeNull();
  });
});

describe("production cross-check", () => {
  test("opening without the integrity job host refuses to boot", () => {
    expect(() =>
      assertOpeningGate({ VENDOR_BID_OPENING_ENABLED: "1" }, "production"),
    ).toThrow("VENDOR_BID_INTEGRITY_JOB_ENABLED=1");
  });

  test("opening with the integrity job host is accepted", () => {
    expect(() =>
      assertOpeningGate({ VENDOR_BID_OPENING_ENABLED: "1", VENDOR_BID_INTEGRITY_JOB_ENABLED: "1" }, "production"),
    ).not.toThrow();
  });

  test("opening off needs no job host, and non-production envs are not cross-checked", () => {
    expect(() => assertOpeningGate({}, "production")).not.toThrow();
    expect(() => assertOpeningGate({ VENDOR_BID_OPENING_ENABLED: "1" }, "test")).not.toThrow();
    expect(() => assertOpeningGate({ VENDOR_BID_OPENING_ENABLED: "1" }, "development")).not.toThrow();
  });
});
