import { describe, expect, test } from "bun:test";
import { loadWompiConfigFromEnv } from "./config.ts";

const keys = {
  WOMPI_PUBLIC_KEY: "pub_test",
  WOMPI_PRIVATE_KEY: "priv_test",
  WOMPI_INTEGRITY_SECRET: "integrity-secret",
  WOMPI_EVENTS_SECRET: "events-secret",
};

describe("loadWompiConfigFromEnv", () => {
  test("returns null without keys, regardless of WOMPI_ENV", () => {
    expect(loadWompiConfigFromEnv({ WOMPI_ENV: "bogus" })).toBeNull();
  });

  test("throws when keys are present and WOMPI_ENV is unknown", () => {
    expect(() => loadWompiConfigFromEnv({ ...keys, WOMPI_ENV: "staging" })).toThrow(
      "WOMPI_ENV is required",
    );
  });

  test("throws when keys are present and WOMPI_ENV is missing", () => {
    expect(() => loadWompiConfigFromEnv({ ...keys })).toThrow("WOMPI_ENV is required");
  });

  test("accepts explicit sandbox and production", () => {
    expect(loadWompiConfigFromEnv({ ...keys, WOMPI_ENV: "Production" })?.environment).toBe(
      "production",
    );
    expect(loadWompiConfigFromEnv({ ...keys, WOMPI_ENV: "sandbox" })?.apiBaseUrl).toBe(
      "https://sandbox.wompi.co/v1",
    );
  });
});
