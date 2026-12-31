// M13 fiscal numbering against a real Postgres (migration 0113). Needs TEST_DATABASE_URL; without it the file is skipped.
// Covers the review-findings #531 (tables with FORCE RLS), #532 (a consecutive is consumed once) and #533 (cross-tenant
// negatives). Rows are never cleaned up; every assertion is scoped to ids created in the test.
import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { fiscalEmissionNumber, fiscalNumberingRange, fiscalQueueItem } from "../../../db/schema.ts";
import { DEV_COPROPERTY_A, DEV_COPROPERTY_B, DEV_MANAGEMENT_COMPANY_ID } from "../../../tenant/dev-store.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies } from "../../../tenant/owner-write.ts";
import { withTenantContext } from "../../../tenant/rls.ts";
import type { TenantContext } from "../../../tenant/types.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
// Always 9 digits: an unpadded remainder can be shorter and fail the NIT rule (6 to 12 digits).
const NIT = `9${String(Date.now() % 100000000).padStart(8, "0")}`;

function tctx(copropertyId: string): TenantContext {
	return {
		userId: randomUUID(),
		managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
		copropertyId,
		roles: ["accountant"],
	};
}

describe.skipIf(!DB_TESTS)("fiscal numbering in Postgres (#531-#533)", () => {
	const prefix = `P${Date.now() % 1000}`;
	const consecutive = 1000n + BigInt(Date.now() % 100000);

	beforeAll(async () => {
		await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
		await ownerInsertCoproperties([
			{ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
			{ id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
		]);
	});


	test("a consecutive is consumed once per issuer and coproperty (#532)", async () => {
		const row = { copropertyId: DEV_COPROPERTY_A, issuerNit: NIT, prefix, consecutive, state: "registrada", cufe: "a".repeat(96) };
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) => tx.insert(fiscalEmissionNumber).values(row));
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) => tx.insert(fiscalEmissionNumber).values(row)),
		).rejects.toThrow();
	});

	test("another coproperty cannot see the consumed number (#533)", async () => {
		const visible = await withTenantContext(tctx(DEV_COPROPERTY_B), (tx) =>
			tx.select().from(fiscalEmissionNumber).where(eq(fiscalEmissionNumber.issuerNit, NIT)),
		);
		expect(visible).toHaveLength(0);
	});

	test("another coproperty cannot insert a row for coproperty A (#533)", async () => {
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_B), (tx) =>
				tx.insert(fiscalEmissionNumber).values({
					copropertyId: DEV_COPROPERTY_A,
					issuerNit: NIT,
					prefix,
					consecutive: consecutive + 1n,
					state: "registrada",
					cufe: "b".repeat(96),
				}),
			),
		).rejects.toThrow();
	});

	test("a rejected number is kept as anulada with the DIAN reason (#534)", async () => {
		const next = consecutive + 2n;
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.insert(fiscalEmissionNumber).values({ copropertyId: DEV_COPROPERTY_A, issuerNit: NIT, prefix, consecutive: next, state: "registrada", cufe: "c".repeat(96) }),
		);
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.update(fiscalEmissionNumber).set({ state: "anulada", reason: "Número duplicado" }).where(eq(fiscalEmissionNumber.consecutive, next)),
		);
		const [row] = await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.select().from(fiscalEmissionNumber).where(eq(fiscalEmissionNumber.consecutive, next)),
		);
		expect(row?.state).toBe("anulada");
		expect(row?.reason).toBe("Número duplicado");
	});
	test("an anulada number is final: it cannot go back to registrada or change its reason (CISO P1)", async () => {
		const number = consecutive + 3n;
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.insert(fiscalEmissionNumber).values({ copropertyId: DEV_COPROPERTY_A, issuerNit: NIT, prefix, consecutive: number, state: "registrada", cufe: "d".repeat(96) }),
		);
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.update(fiscalEmissionNumber).set({ state: "anulada", reason: "Número duplicado" }).where(eq(fiscalEmissionNumber.consecutive, number)),
		);
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalEmissionNumber).set({ state: "registrada" }).where(eq(fiscalEmissionNumber.consecutive, number)),
			),
		).rejects.toThrow();
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalEmissionNumber).set({ reason: "otro motivo" }).where(eq(fiscalEmissionNumber.consecutive, number)),
			),
		).rejects.toThrow();
		const [row] = await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.select().from(fiscalEmissionNumber).where(eq(fiscalEmissionNumber.consecutive, number)),
		);
		expect(row?.state).toBe("anulada");
		expect(row?.reason).toBe("Número duplicado");
	});

	test("a registered number cannot be re-keyed or moved to anulada without a reason (CISO P1)", async () => {
		const number = consecutive + 4n;
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.insert(fiscalEmissionNumber).values({ copropertyId: DEV_COPROPERTY_A, issuerNit: NIT, prefix, consecutive: number, state: "registrada", cufe: "e".repeat(96) }),
		);
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalEmissionNumber).set({ consecutive: number + 100n }).where(eq(fiscalEmissionNumber.consecutive, number)),
			),
		).rejects.toThrow();
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalEmissionNumber).set({ state: "anulada" }).where(eq(fiscalEmissionNumber.consecutive, number)),
			),
		).rejects.toThrow();
	});

	test("numbering ranges of one issuer and prefix cannot overlap (senior review final, slot 0113)", async () => {
		const rangePrefix = `R${Date.now() % 1000}`;
		const base = { copropertyId: DEV_COPROPERTY_A, issuerNit: NIT, prefix: rangePrefix, validUntil: "2027-12-31" };
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.insert(fiscalNumberingRange).values({ ...base, rangeFrom: 1n, rangeTo: 1000n }),
		);
		await expect(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.insert(fiscalNumberingRange).values({ ...base, rangeFrom: 500n, rangeTo: 1500n }),
			),
		).rejects.toThrow();
		// The next authorized range starts after the previous one ends.
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.insert(fiscalNumberingRange).values({ ...base, rangeFrom: 1001n, rangeTo: 2000n }),
		);
	});
});

describe.skipIf(!DB_TESTS)("fiscal queue item guard in Postgres (#531, #534)", () => {
	// Always 9 digits, as the NIT line above: an unpadded remainder can be shorter than 6 digits.
	const issuerNit = `7${String(Date.now() % 100000000).padStart(8, "0")}`;
	const prefix = `G${Date.now() % 1000}`;
	let id = "";

	const jsonb = (value: unknown) => sql`${JSON.stringify(value)}::text::jsonb`;
	const item = (overrides: Partial<typeof fiscalQueueItem.$inferInsert> = {}): typeof fiscalQueueItem.$inferInsert => ({
		copropertyId: DEV_COPROPERTY_A,
		issuerNit,
		prefix,
		state: "a_emitir",
		preInvoice: jsonb({ provider: "manual-dian", totalMinor: "1000" }),
		anuladas: jsonb([]),
		...overrides,
	});

	/** Drizzle wraps the Postgres error; the trigger message lives in the cause. */
	async function expectDbError(run: Promise<unknown>, pattern: RegExp): Promise<void> {
		try {
			await run;
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			const cause = err instanceof Error && err.cause instanceof Error ? err.cause.message : "";
			expect(`${message}\n${cause}`).toMatch(pattern);
			return;
		}
		throw new Error("expected the database to refuse the statement");
	}

	beforeAll(async () => {
		await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administradora Dev S.A.S." });
		await ownerInsertCoproperties([
			{ id: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
			{ id: DEV_COPROPERTY_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
		]);
		const [row] = await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) => tx.insert(fiscalQueueItem).values(item()).returning());
		if (!row) throw new Error("queue fixture insert returned no row");
		id = row.id;
	});

	test("a legal transition is saved", async () => {
		const [row] = await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx.update(fiscalQueueItem).set({ state: "registrada" }).where(eq(fiscalQueueItem.id, id)).returning(),
		);
		expect(row?.state).toBe("registrada");
	});

	test("an illegal transition is refused by the database", async () => {
		await expectDbError(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalQueueItem).set({ state: "cancelada" }).where(eq(fiscalQueueItem.id, id)),
			),
			/cannot move from registrada to cancelada/,
		);
	});

	test("the pre-invoice and the item identity are immutable", async () => {
		await expectDbError(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalQueueItem).set({ preInvoice: jsonb({ provider: "manual-dian", totalMinor: "9999" }) }).where(eq(fiscalQueueItem.id, id)),
			),
			/permission denied|identity is immutable/,
		);
	});

	test("anuladas only grows: a rejected consecutive is never removed (#534)", async () => {
		await withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
			tx
				.update(fiscalQueueItem)
				.set({ anuladas: jsonb([{ prefix, consecutive: "12", reason: "Número duplicado" }]) })
				.where(eq(fiscalQueueItem.id, id)),
		);
		await expectDbError(
			withTenantContext(tctx(DEV_COPROPERTY_A), (tx) =>
				tx.update(fiscalQueueItem).set({ anuladas: jsonb([]) }).where(eq(fiscalQueueItem.id, id)),
			),
			/append-only/,
		);
	});

	test("another coproperty cannot see the queue item (#533)", async () => {
		const rows = await withTenantContext(tctx(DEV_COPROPERTY_B), (tx) => tx.select().from(fiscalQueueItem));
		expect(rows.filter((r) => r.id === id)).toHaveLength(0);
	});
});
