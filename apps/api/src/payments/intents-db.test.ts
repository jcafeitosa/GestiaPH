// Payment intents (M9) against a real Postgres: tenant A never reads, writes or moves tenant B's intents (FORCE RLS on
// payment_intents, migration 0100). Needs TEST_DATABASE_URL with migration 0100 applied. Without it the file is skipped.
import { beforeAll, describe, expect, test } from "bun:test";
import { db } from "../db/client.ts";
import { user } from "../db/auth-schema.ts";
import { paymentIntents, units } from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerTx } from "../tenant/owner-write.ts";
import type { TenantScope } from "../tenant/rls.ts";
import { findPaymentIntent, insertPaymentIntent } from "./intents.ts";
import { paymentReference } from "./reference.ts";
import { withTenantContext } from "../tenant/rls.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO_A = "5a5a5a5a-0000-4000-8000-00000000000a";
const CO_B = "5b5b5b5b-0000-4000-8000-00000000000b";
const scopeA: TenantScope = { userId: DEV_USER_ALPHA, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID };
const scopeB: TenantScope = { ...scopeA, copropertyId: CO_B };

describe.skipIf(!DB_TESTS)("payment intents: tenant isolation (migration 0100)", () => {
	beforeAll(async () => {
		await db
			.insert(user)
			.values({
				id: DEV_USER_ALPHA,
				name: "Dev Alpha",
				email: "dev-alpha@example.test",
				emailVerified: true,
				createdAt: new Date(),
				updatedAt: new Date(),
			})
			.onConflictDoNothing();
		await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
		await ownerInsertCoproperties([
			{ id: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Intents A", countryCode: "CO" },
			{ id: CO_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Intents B", countryCode: "CO" },
		]);
		await ownerTx(CO_A, (tx) =>
			tx.insert(paymentIntents).values({
				copropertyId: CO_A,
				reference: "iso-ref-A",
				amountMinor: 150000n,
				createdByUserId: DEV_USER_ALPHA,
			}).onConflictDoNothing(),
		);
		await ownerTx(CO_B, (tx) =>
			tx.insert(paymentIntents).values({
				copropertyId: CO_B,
				reference: "iso-ref-B",
				amountMinor: 90000n,
				createdByUserId: DEV_USER_ALPHA,
			}).onConflictDoNothing(),
		);
	});

	test("tenant A reads its own intent", async () => {
		const row = await findPaymentIntent(scopeA, "iso-ref-A");
		expect(row?.amountMinor).toBe(150000n);
	});

	test("tenant A cannot read tenant B's intent (null, like a missing one)", async () => {
		expect(await findPaymentIntent(scopeA, "iso-ref-B")).toBeNull();
	});

	test("tenant A cannot write an intent into tenant B's coproperty (WITH CHECK)", async () => {
		const forgedRef = `forged-${crypto.randomUUID()}`;
		await expect(
			withTenantContext(scopeA, (tx) =>
				tx.insert(paymentIntents).values({
					copropertyId: CO_B,
					reference: forgedRef,
					amountMinor: 1n,
					createdByUserId: DEV_USER_ALPHA,
				}),
			),
		).rejects.toThrow();
		expect(await findPaymentIntent(scopeB, forgedRef)).toBeNull();
	});

	test("insertPaymentIntent writes only under the caller's coproperty", async () => {
		const unitA = crypto.randomUUID();
		await ownerTx(CO_A, (tx) =>
			tx.insert(units).values({
				id: unitA,
				copropertyId: CO_A,
				countryCode: "CO",
				unitCode: `A-${unitA.slice(0, 8)}`,
				unitType: "apartamento",
				kindCode: "apartamento",
			}).onConflictDoNothing(),
		);
		const reference = paymentReference(CO_A, "TEST0001");
		await insertPaymentIntent(scopeA, { unitId: unitA, amountMinor: 5000n, reference });
		expect((await findPaymentIntent(scopeA, reference))?.amountMinor).toBe(5000n);
		expect(await findPaymentIntent(scopeB, reference)).toBeNull();
	});
});
