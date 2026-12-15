// M8 account statement against Postgres: derived balance, aging and late interest from
// the jurisdiction rule, capped by usury. Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { db } from "../../db/client.ts";
import { user } from "../../db/auth-schema.ts";
import { billingCharges, jurisdictionRules, units } from "../../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import { withTenantContext, type TenantScope } from "../../tenant/rls.ts";
import { statementOfUnit } from "./handlers.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
// A country no real package uses, so the shared test database never collides.
const CO = crypto.randomUUID();
const COUNTRY = "ZY";
const scope: TenantScope = { userId: DEV_USER_ALPHA, copropertyId: CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };

describe.skipIf(!DB_TESTS)("M8 account statement (Postgres)", () => {
  const unitId = crypto.randomUUID();

  beforeAll(async () => {
    await db.insert(user).values({
      id: DEV_USER_ALPHA,
      name: "Dev Alpha",
      email: "dev-alpha-statement@example.test",
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    }).onConflictDoNothing();
    await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
    await ownerInsertCoproperties([
      { id: CO, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Statement", countryCode: COUNTRY },
    ]);
    await ownerTx(CO, async (tx) => {
      await tx.insert(units).values({
        id: unitId,
        copropertyId: CO,
        countryCode: COUNTRY,
        unitCode: "Z-101",
        unitType: "apartamento",
        kindCode: "apartamento",
      }).onConflictDoNothing();
      await tx.insert(jurisdictionRules).values({
        countryCode: COUNTRY,
        ruleKey: "interest.late",
        ruleValue: { annualRateBps: "2400", usuryAnnualRateBps: "3000" },
        sourceRef: "test source: certified rate",
        validFrom: "2026-01-01",
      }).onConflictDoNothing();
      await tx.insert(billingCharges).values({
        copropertyId: CO,
        countryCode: COUNTRY,
        unitId,
        period: "2026-01-01",
        concept: "Cuota de administración",
        amountMinor: 10_000_000n,
        fundKind: "operativo",
        dueDate: "2026-01-10",
        createdBy: DEV_USER_ALPHA,
      });
    });
  });

  test("balance includes capped late interest and aging follows the due date", async () => {
    const statement = await withTenantContext(scope, (tx) => statementOfUnit(tx, CO, unitId, "2026-02-15"));
    expect(statement.interest_status).toBe("applied");
    expect(statement.aging_status).toBe("mora_31_60");
    const charge = statement.charges[0];
    expect(charge).toBeDefined();
    // 10,000,000 * 2400bps * 36 days / (10000 * 365), floored.
    expect(charge?.accrued_interest_minor).toBe("236712");
    expect(statement.balance_minor).toBe((10_000_000n + 236_712n).toString());
  });

  test("a country without a rule shows zero interest and says why", async () => {
    const other = crypto.randomUUID();
    const otherUnit = crypto.randomUUID();
    await ownerInsertCoproperties([
      { id: other, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "No rule", countryCode: "YY" },
    ]);
    await ownerTx(other, async (tx) => {
      await tx.insert(units).values({
        id: otherUnit,
        copropertyId: other,
        countryCode: "YY",
        unitCode: "Y-101",
        unitType: "apartamento",
        kindCode: "apartamento",
      }).onConflictDoNothing();
      await tx.insert(billingCharges).values({
        copropertyId: other,
        countryCode: "YY",
        unitId: otherUnit,
        period: "2026-01-01",
        concept: "Cuota sin regla",
        amountMinor: 10_000_000n,
        fundKind: "operativo",
        dueDate: "2026-01-10",
        createdBy: DEV_USER_ALPHA,
      });
    });
    const otherScope: TenantScope = { ...scope, copropertyId: other };
    const statement = await withTenantContext(otherScope, (tx) => statementOfUnit(tx, other, otherUnit, "2026-02-15"));
    // A real overdue charge in a country with no rule: zero interest and the reason, never a default rate.
    expect(statement.interest_status).toBe("sin_regla_certificada");
    expect(statement.charges.map((charge) => charge.concept)).toEqual(["Cuota sin regla"]);
    expect(statement.charges[0]?.accrued_interest_minor).toBe("0");
    expect(statement.balance_minor).toBe("10000000");
  });
});
