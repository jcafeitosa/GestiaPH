import { readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import { PILOT_CONSENT_TEXT, PILOT_CONSENT_VERSION } from "../../../../marketing/src/lib/pilot-consent.ts";

// The pilot form shows PILOT_CONSENT_TEXT and sends PILOT_CONSENT_VERSION. The API stores the text
// of that version in migration 0090. This keeps the visible text and the stored text from drifting apart.
const migration = readFileSync(
  new URL("../../../db/migrations/0090_platform_pilot_lead_intake.sql", import.meta.url),
  "utf8",
);

describe("pilot consent copy", () => {
  it("the site text equals the text stored for the version the site sends", () => {
    const insert = migration.match(
      /INSERT INTO "platform_consent_version" \("version", "consent_text"\) VALUES \(\s*'([^']+)',\s*'((?:[^']|'')+)'\s*\);/,
    );
    expect(insert).not.toBeNull();
    const storedVersion = insert![1]!;
    const storedText = insert![2]!;
    expect(storedVersion).toBe(PILOT_CONSENT_VERSION);
    expect(storedText.replaceAll("''", "'")).toBe(PILOT_CONSENT_TEXT);
  });
});
