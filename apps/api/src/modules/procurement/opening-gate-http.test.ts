// M43 opening gate on the HTTP routes (condition B): while disabled, both opening routes answer 503 before auth or
// any database access; when enabled they go through the normal handler chain. No database.
import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";

const BID = "0b1c2d3e-4f50-4617-8899-aabbccddeeff";
const PATHS = [`/v1/vendor-bids/${BID}/opening`, `/v1/vendor-bids/${BID}/opening/countersign`];

describe("opening routes behind the gate", () => {
  test("disabled: both routes answer 503 opening_disabled without a session", async () => {
    const app = createApp({ isOpeningEnabled: () => false });
    for (const path of PATHS) {
      const res = await app.handle(new Request(`http://localhost${path}`, { method: "POST" }));
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({
        error: "opening_disabled",
        message: "La apertura de propuestas no está habilitada en este entorno.",
      });
    }
  });

});
