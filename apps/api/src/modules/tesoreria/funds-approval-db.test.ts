// #544 (M45 RN-9): an outflow above the council threshold needs a verified approval record — the id
// must exist in this coproperty, be approved and match the act's subject. The lookup is the M36 store
// read (tenant-scoped by RLS); the decision is the tesoreria domain rule (planOutflow).
// Needs TEST_DATABASE_URL (migrations applied, via scripts/test-db.sh).
import { beforeEach, describe, expect, test } from "bun:test";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { castApprovalVote, createApproval, getVerifiedApprovalRecord } from "../governance/store.ts";
import { resetApprovalFixtures } from "../governance/fixture-store.ts";
import { planOutflow, type Fund, type FundsPolicy } from "./domain/funds.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

const ctx = (userId: string, copropertyId = DEV_COPROPERTY_A): TenantContext => ({
	userId,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId,
	roles: ["presidente_consejo", "consejero"],
});

const POLICY: FundsPolicy = {
	spendingApprovalThreshold: 1_000_000n,
	allowedApproverRoles: ["presidente", "consejero"],
	allowedReconcilerRoles: ["revisor_fiscal"],
};

const FUND: Fund = {
	id: "f-imp",
	coPropertyId: DEV_COPROPERTY_A,
	kind: "imprevistos",
	currency: "COP",
	status: "abierto",
	openingBalance: 5_000_000n,
};

function outflow(overrides: Partial<Parameters<typeof planOutflow>[0]> = {}) {
	return planOutflow({
		fund: FUND,
		movements: [],
		amount: 2_000_000n,
		approvalRecordId: "appr-spend-1",
		approverRoles: ["presidente", "consejero"],
		registeredByRole: "tesorero_consejo",
		postedOn: "2026-11-01",
		policy: POLICY,
		allowedFundKinds: ["imprevistos", "extraordinario"],
		subjectType: "payment_intent",
		subjectId: "pay-1",
		...overrides,
	});
}

describe.skipIf(!DB_TESTS)("#544: outflow above threshold needs a verified approval record", () => {
	beforeEach(async () => {
		resetDevTenantStore();
		await resetApprovalFixtures();
		await createApproval(ctx("20000000-0000-4000-8000-0000000000c1"), {
			id: "appr-spend-1",
			title: "Pago proveedor",
			amountMinor: 2_000_000,
			quorum: "double",
			votesRequired: 2,
			moduleRef: "M36",
			mode: "DUAL",
			order: "parallel",
			subjectType: "payment_intent",
			subjectId: "pay-1",
		});
	});

	test("free-text id without a resolved record refuses above the threshold", () => {
		expect(() => outflow()).toThrowError(/not found/);
	});

	test("pending approval refuses as not yet approved", async () => {
		const record = await getVerifiedApprovalRecord(ctx("20000000-0000-4000-8000-0000000000c1"), "appr-spend-1");
		expect(record).toMatchObject({ id: "appr-spend-1", status: "pending" });
		expect(() => outflow({ verifiedApprovalRecord: record })).toThrowError(/not approved/);
	});

	test("approved approval for the same subject authorizes; another subject refuses", async () => {
		await castApprovalVote(ctx("20000000-0000-4000-8000-0000000000c1"), "appr-spend-1", "approve");
		await castApprovalVote(ctx("20000000-0000-4000-8000-0000000000c2"), "appr-spend-1", "approve");
		const record = await getVerifiedApprovalRecord(ctx("20000000-0000-4000-8000-0000000000c1"), "appr-spend-1");
		expect(record).toMatchObject({ status: "approved", subjectType: "payment_intent", subjectId: "pay-1" });

		const draft = outflow({ verifiedApprovalRecord: record });
		expect(draft.sourceRef).toBe("appr-spend-1");
		expect(() => outflow({ verifiedApprovalRecord: record, subjectId: "pay-2" })).toThrowError(
			/does not match/,
		);
	});

	test("another coproperty cannot see or spend this approval record", async () => {
		const foreign = await getVerifiedApprovalRecord(
			ctx("20000000-0000-4000-8000-0000000000c1", DEV_COPROPERTY_B),
			"appr-spend-1",
		);
		expect(foreign).toBeNull();
		expect(() => outflow({ verifiedApprovalRecord: foreign })).toThrowError(/not found/);
	});

	test("below the threshold no approval record is due", () => {
		const draft = outflow({ amount: 1_000_000n, approvalRecordId: null, subjectType: "", subjectId: "" });
		expect(draft.amount).toBe(-1_000_000n);
	});
});
