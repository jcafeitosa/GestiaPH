// Cartera jurisdiction lookup against Postgres. Gated on TEST_DATABASE_URL.
import { describe, expect, test } from "bun:test";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { jurisdictionRules } from "../../db/schema.ts";
import { LateInterestRuleError } from "./domain/late-interest.ts";
import { loadLateInterestRule } from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("loadLateInterestRule (Postgres)", () => {
  // A country code no real package uses, so the shared test database never collides.
  const COUNTRY = "ZZ";

  async function insertRule(validFrom: string, value: Record<string, unknown>): Promise<void> {
    await db
      .insert(jurisdictionRules)
      .values({
        countryCode: COUNTRY,
        ruleKey: "interest.late",
        ruleValue: value,
        sourceRef: "test source: Superfinanciera certification",
        validFrom,
      })
      .onConflictDoNothing();
  }

  test("reads the latest rule valid on the date and parses its source", async () => {
    await insertRule("2026-01-01", { annualRateBps: "2000", usuryAnnualRateBps: "2800" });
    await insertRule("2026-12-01", { annualRateBps: "2400", usuryAnnualRateBps: "3000" });
    const rule = await db.transaction((tx) => loadLateInterestRule(tx, COUNTRY, "2026-12-15"));
    expect(rule?.annualRateBps).toBe(2_400n);
    expect(rule?.usuryAnnualRateBps).toBe(3_000n);
    expect(rule?.sourceRef).toContain("Superfinanciera");
    const older = await db.transaction((tx) => loadLateInterestRule(tx, COUNTRY, "2026-06-15"));
    expect(older?.annualRateBps).toBe(2_000n);
  });

  test("returns null for a country without a rule and rejects an uncertified one", async () => {
    expect(await db.transaction((tx) => loadLateInterestRule(tx, "QQ", "2026-12-15"))).toBeNull();
    await insertRule("2026-11-01", { usuryAnnualRateBps: "3000" });
    // The 2026-12-01 row is still the latest; use a date before it to hit the uncertified one.
    await expect(db.transaction((tx) => loadLateInterestRule(tx, COUNTRY, "2026-11-15"))).rejects.toThrow(
      LateInterestRuleError,
    );
  });

  test("cleanup keeps the shared database tidy", async () => {
    await db.delete(jurisdictionRules).where(and(eq(jurisdictionRules.countryCode, COUNTRY), eq(jurisdictionRules.ruleKey, "interest.late")));
    expect(await db.transaction((tx) => loadLateInterestRule(tx, COUNTRY, "2026-12-15"))).toBeNull();
  });
});
