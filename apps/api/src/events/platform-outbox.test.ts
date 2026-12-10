import { describe, expect, test } from "bun:test";
import {
  mapPlatformOutboxRow,
  PLATFORM_COUNTRY_CODE,
  PLATFORM_NO_COPROPERTY,
  PlatformOutbox,
  PlatformOutboxUnavailableError,
} from "./platform-outbox.ts";

describe("mapPlatformOutboxRow", () => {
  test("maps topic, payload and created_at and fills documented sentinels", () => {
    const createdAt = new Date("2026-01-02T03:04:05Z");
    const event = mapPlatformOutboxRow(
      { id: "7d1f0c1e-0000-4000-8000-000000000001", topic: "platform.lead.won", payload: { lead_id: "l1" }, createdAt },
      5n,
    );
    expect(event).toEqual({
      seq: 5n,
      eventId: "7d1f0c1e-0000-4000-8000-000000000001",
      copropertyId: PLATFORM_NO_COPROPERTY,
      countryCode: PLATFORM_COUNTRY_CODE,
      streamId: "platform.lead.won",
      streamVersion: 0,
      type: "platform.lead.won",
      payload: { lead_id: "l1" },
      occurredAt: createdAt,
      correlationId: null,
    });
  });
});

describe("PlatformOutbox", () => {
  test("fails closed: fetch and markPublished throw instead of redelivering the table", async () => {
    const outbox = new PlatformOutbox(() => {
      throw new Error("runInTx must not be called");
    });
    await expect(outbox.fetchUnpublished(10)).rejects.toBeInstanceOf(PlatformOutboxUnavailableError);
    await expect(outbox.markPublished([1n])).rejects.toBeInstanceOf(PlatformOutboxUnavailableError);
  });
});
