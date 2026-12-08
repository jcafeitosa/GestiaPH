import { describe, expect, test } from "bun:test";
import { wompiEventChecksum, verifyWompiEventChecksum } from "./webhook.ts";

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
    const secret = "prod_events_OcHnIzeBl5socpwByQ4hA52Em3USQ93Z";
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