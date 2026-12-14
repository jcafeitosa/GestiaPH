/**
 * Cartera (M8) service helpers: the only place that reads jurisdiction data for
 * the money rules. The domain stays pure; this file hands it the versioned row.
 */
import { and, desc, eq, lte } from "drizzle-orm";
import { jurisdictionRules } from "../../db/schema.ts";
import type { DbTx } from "../../tenant/rls.ts";
import {
  lateInterestRuleFromJurisdiction,
  type LateInterestRule,
} from "./domain/late-interest.ts";

/** Rule key of the late-interest package in `jurisdiction_rule`. */
export const LATE_INTEREST_RULE_KEY = "interest.late";

/**
 * Latest `interest.late` row of the country valid on `asOf` (YYYY-MM-DD).
 * Returns null when the country has no rule yet; a rule with uncertified
 * rates throws LateInterestRuleError instead of falling back to a number.
 */
export async function loadLateInterestRule(
  tx: DbTx,
  countryCode: string,
  asOf: string,
): Promise<LateInterestRule | null> {
  const [row] = await tx
    .select({
      ruleValue: jurisdictionRules.ruleValue,
      sourceRef: jurisdictionRules.sourceRef,
      validFrom: jurisdictionRules.validFrom,
    })
    .from(jurisdictionRules)
    .where(
      and(
        eq(jurisdictionRules.countryCode, countryCode),
        eq(jurisdictionRules.ruleKey, LATE_INTEREST_RULE_KEY),
        lte(jurisdictionRules.validFrom, asOf),
      ),
    )
    .orderBy(desc(jurisdictionRules.validFrom))
    .limit(1);
  return row ? lateInterestRuleFromJurisdiction(row) : null;
}
