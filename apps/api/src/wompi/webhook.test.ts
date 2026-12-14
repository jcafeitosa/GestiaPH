import { describe, expect, test } from "bun:test";
import {
  isWompiEventFresh,
  verifyWompiEventChecksum,
  wompiEnvironmentMatches,
  wompiEventChecksum,
  wompiEventEnvironment,
  WOMPI_EVENT_MAX_SKEW_SECONDS,
} from "./webhook.ts";

/** Ejemplo documentado en https://docs.wompi.co/docs/colombia/eventos/ */
describe("wompiEventChecksum", () => {
  test("matches Wompi docs sample concatenation", () => {
    const data = {
      transaction: {
        id: "1234-1610641025-49201",
        status: "APPROVED",
        amount_in_cents: 4490000,
      },
    };
    const signature = {
      properties: [
        "transaction.id",
        "transaction.status",
        "transaction.amount_in_cents",
      ],
      checksum: "",
    };
    const secret = "test-events-secret";
    const timestamp = 1530291411;
    const digest = wompiEventChecksum({
      data,
      signature,
      timestamp,
      eventsSecret: secret,
    });
    expect(digest).toHaveLength(64);
    const envelope = {
      event: "transaction.updated",
      data,
      timestamp,
      signature: { ...signature, checksum: digest },
    };
    expect(verifyWompiEventChecksum(envelope, secret, digest)).toBe(true);
    expect(
      verifyWompiEventChecksum(
        {
          ...envelope,
          signature: { ...signature, checksum: "a".repeat(64) },
        },
        secret,
        null,
      ),
    ).toBe(false);
  });
});


describe("isWompiEventFresh (#345 replay window)", () => {
  const now = 1_800_000_000;

  test("now and both window edges are fresh", () => {
    expect(isWompiEventFresh(now, now)).toBe(true);
    expect(isWompiEventFresh(now - WOMPI_EVENT_MAX_SKEW_SECONDS, now)).toBe(true);
    expect(isWompiEventFresh(now + WOMPI_EVENT_MAX_SKEW_SECONDS, now)).toBe(true);
  });

  test("one second outside either edge is stale", () => {
    expect(isWompiEventFresh(now - WOMPI_EVENT_MAX_SKEW_SECONDS - 1, now)).toBe(false);
    expect(isWompiEventFresh(now + WOMPI_EVENT_MAX_SKEW_SECONDS + 1, now)).toBe(false);
  });

  test("non-finite timestamps are never fresh", () => {
    expect(isWompiEventFresh(Number.NaN, now)).toBe(false);
    expect(isWompiEventFresh(Number.POSITIVE_INFINITY, now)).toBe(false);
    expect(isWompiEventFresh(now, Number.NaN)).toBe(false);
  });

  test("a custom window narrows the accepted range", () => {
    expect(isWompiEventFresh(now - 60, now, 60)).toBe(true);
    expect(isWompiEventFresh(now - 61, now, 60)).toBe(false);
  });
});

describe("wompiEventEnvironment / wompiEnvironmentMatches (#345)", () => {
  test("wire values map to the configured environments", () => {
    expect(wompiEventEnvironment("test")).toBe("sandbox");
    expect(wompiEventEnvironment("sandbox")).toBe("sandbox");
    expect(wompiEventEnvironment("prod")).toBe("production");
    expect(wompiEventEnvironment("production")).toBe("production");
    expect(wompiEventEnvironment(" TEST ")).toBe("sandbox");
  });

  test("missing or unknown values map to null (fail closed)", () => {
    expect(wompiEventEnvironment(undefined)).toBeNull();
    expect(wompiEventEnvironment("")).toBeNull();
    expect(wompiEventEnvironment("staging")).toBeNull();
  });

  test("matches only the equal environment", () => {
    expect(wompiEnvironmentMatches("test", "sandbox")).toBe(true);
    expect(wompiEnvironmentMatches("prod", "production")).toBe(true);
    expect(wompiEnvironmentMatches("prod", "sandbox")).toBe(false);
    expect(wompiEnvironmentMatches(undefined, "sandbox")).toBe(false);
  });
});
