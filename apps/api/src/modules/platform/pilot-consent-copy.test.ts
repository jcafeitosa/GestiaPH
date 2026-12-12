import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import { PILOT_CONSENT_TEXT, PILOT_CONSENT_VERSION } from "../../../../marketing/src/lib/pilot-consent.ts";

// The pilot form shows PILOT_CONSENT_TEXT and sends PILOT_CONSENT_VERSION. The API stores the text of each
// version in a migration (platform_consent_version). This keeps the visible text and the stored text from drifting.
const migrationsDir = new URL("../../../db/migrations/", import.meta.url);
const migrationSql = readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .map((f) => readFileSync(new URL(f, migrationsDir), "utf8"))
  .join("\n");

describe("pilot consent copy", () => {
  it("the site text equals the text stored for the version the site sends", () => {
    const insert = migrationSql.match(
      /INSERT INTO "platform_consent_version" \("version", "consent_text"\) VALUES \(\s*'([^']+)',\s*'((?:[^']|'')+)'\s*\);/g,
    )?.find((stmt) => stmt.includes(`'${PILOT_CONSENT_VERSION}'`));
    expect(insert).toBeDefined();
    const storedText = insert!.match(/'((?:[^']|'')+)'\s*\);$/)![1]!.replaceAll("''", "'");
    expect(storedText).toBe(PILOT_CONSENT_TEXT);
  });
});
