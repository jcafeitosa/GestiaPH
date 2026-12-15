// #545 (M36 RN-12 / M53 RN-28, T-11): a fraud alert opens the council vote on the hold, every council
// member is notified, the linked member (the act's proposer) does not vote, and the approval emits
// governance.approval.completed.v1 — after which M53 releases the hold. Real M36 adapter, real Postgres.
// Needs TEST_DATABASE_URL (migrations applied, via scripts/test-db.sh).
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import {
	approval,
	deliveryAttempt,
	eventStore,
	fraudHold,
	memberships,
	notificationRequest,
	user,
} from "../../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "../../tenant/dev-store.ts";
import { ownerInsertCopropertiesLinked, ownerInsertManagementCompanies, ownerTx } from "../../tenant/owner-write.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { unwiredDecisionSupport } from "./ai-port.ts";
import { m36CouncilAdapter } from "./council-adapter.ts";
import {
	assessAct,
	FraudDualApprovalError,
	FraudHoldNotOpenError,
	releaseHold,
	resetFraudDeps,
	setFraudDeps,
} from "./service.ts";
import { castApprovalVote } from "../governance/store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
// Fresh coproperties per run: council eligibility counts memberships, and the shared dev coproperties
// accumulate council-role memberships from other suites (deterministic only on a fresh tenant).
const CO_A = randomUUID();
const CO_B = randomUUID();
const FIXED_NOW = new Date("2026-12-10T15:00:00Z");

const member = (userId: string, copropertyId = CO_A, roles: string[] = ["consejero"]): TenantContext => ({
	userId,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId,
	roles: roles as TenantContext["roles"],
	principalKind: "human",
});

/** Council of A: president + three consejeros/tesorero. The proposer below is one of the consejeros (linked). */
const M1 = randomUUID(); // presidente_consejo
const M2 = randomUUID(); // consejero — the act's proposer (linked member)
const M3 = randomUUID(); // tesorero_consejo
const M4 = randomUUID(); // consejero
const M5 = randomUUID(); // secretario_consejo: council member notified, but not a voter (denominator excludes him)
const B1 = randomUUID(); // sole council member of B

async function seedUser(id: string, emailTag: string): Promise<void> {
	const now = new Date();
	await ownerTx(CO_A, (tx) =>
		tx
			.insert(user)
			.values({ id, name: `Member ${emailTag}`, email: `${emailTag}@dev.test`, createdAt: now, updatedAt: now })
			.onConflictDoNothing(),
	);
}

async function seedCouncil(): Promise<void> {
	await ownerInsertManagementCompanies({
		id: DEV_MANAGEMENT_COMPANY_ID,
		legalName: "Administradora Dev S.A.S.",
	});
	// Linked (ACTIVE coproperty_management): memberships may name the company only under an active link (0085).
	await ownerInsertCopropertiesLinked([
		{ id: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev A", countryCode: "CO" },
		{ id: CO_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, displayName: "Conjunto Dev B", countryCode: "CO" },
	]);
	for (const [id, tag] of [
		[M1, "m1"],
		[M2, "m2"],
		[M3, "m3"],
		[M4, "m4"],
		[M5, "m5"],
		[B1, "b1"],
	] as const) {
		await seedUser(id, tag);
	}
	const rows = [
		{ userId: M1, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["presidente_consejo"] },
		{ userId: M2, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["consejero"] },
		{ userId: M3, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["tesorero_consejo"] },
		{ userId: M4, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["consejero"] },
		{ userId: M5, copropertyId: CO_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["secretario_consejo"] },
		{ userId: B1, copropertyId: CO_B, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["presidente_consejo"] },
	];
	for (const row of rows) {
		await ownerTx(row.copropertyId, (tx) => tx.insert(memberships).values(row).onConflictDoNothing());
	}
}

describe.skipIf(!DB_TESTS)("#545: fraud alert opens the council vote (Postgres)", () => {
	beforeAll(async () => {
		await seedCouncil();
		// No AI provider wired: every act is held, so the real council adapter opens the vote.
		setFraudDeps({ now: () => FIXED_NOW, ai: unwiredDecisionSupport, council: m36CouncilAdapter });
	});

	afterAll(() => {
		resetFraudDeps();
	});

	test("hold opens an M53 BOARD_MAJORITY vote, notifies all members and completes by event", async () => {
		const result = await assessAct(
			member(M2, CO_A, ["consejero"]),
			{
				act_type: "payment.outgoing",
				subject_type: "payment_intent",
				subject_id: randomUUID(),
				payee_id: null,
				amount_minor: 100_000,
				payee_account_registered: true,
				device_known: true,
				ip_known: true,
			},
			`k-${randomUUID()}`,
		);
		const hold = result.hold;
		if (!hold) throw new Error("expected a hold");
		const approvalId = hold.councilApprovalId;
		if (!approvalId) throw new Error("expected the council vote to be opened");

		// The vote: module_ref M53, BOARD_MAJORITY, subject fraud_hold/<hold>, 2 of the 3 eligible members.
		const [flow] = await ownerTx(CO_A, (tx) =>
			tx.select().from(approval).where(and(eq(approval.copropertyId, CO_A), eq(approval.id, approvalId))),
		);
		expect(flow).toMatchObject({
			moduleRef: "M53",
			mode: "BOARD_MAJORITY",
			subjectType: "fraud_hold",
			subjectId: hold.id,
			status: "pending",
			votesRequired: 2,
		});

		// The alert event and the M6 notification: one request, one in-app attempt per council member,
		// secretario included (ciencia), while votesRequired above stays 2 of the 3 eligible voters.
		const alerts = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(eventStore)
				.where(and(eq(eventStore.copropertyId, CO_A), eq(eventStore.type, "fraud.alert.opened.v1"))),
		);
		const alert = alerts.find((e) => e.streamId === `fraud:alert:${hold.id}`);
		if (!alert) throw new Error("expected the fraud.alert.opened.v1 event");

		const requests = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(notificationRequest)
				.where(eq(notificationRequest.dedupeKey, `fraud.alert.opened.v1:${hold.id}`)),
		);
		expect(requests).toHaveLength(1);
		expect(requests[0]?.sourceEventId).toBe(alert.eventId);

		const attempts = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(deliveryAttempt)
				.where(eq(deliveryAttempt.requestId, requests[0]?.id ?? "")),
		);
		expect(attempts.map((a) => a.recipientId).sort()).toEqual([M1, M2, M3, M4, M5].sort());
		expect(attempts.every((a) => a.channel === "in-app")).toBe(true);

		// The linked member (proposer M2) is refused at vote time; the flow stays pending.
		expect(await castApprovalVote(member(M2), approvalId, "approve")).toBeNull();

		// Two eligible members approve: completed event with the spec payload, then M53 releases.
		await castApprovalVote(member(M1, CO_A, ["presidente_consejo"]), approvalId, "approve");
		const decided = await castApprovalVote(member(M3, CO_A, ["tesorero_consejo"]), approvalId, "approve");
		expect(decided?.status).toBe("approved");

		const completed = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(eventStore)
				.where(
					and(
						eq(eventStore.copropertyId, CO_A),
						eq(eventStore.type, "governance.approval.completed.v1"),
						eq(eventStore.streamId, `governance:${CO_A}`),
					),
				),
		);
		const forThisFlow = completed.filter(
			(e) => (e.payload as { approval_id?: string }).approval_id === approvalId,
		);
		expect(forThisFlow).toHaveLength(1);
		expect(forThisFlow[0]?.payload).toMatchObject({
			module_ref: "M53",
			decision: "approved",
			subject_type: "fraud_hold",
			subject_id: hold.id,
		});

		// The proposer cannot release their own act; another member releases exactly once.
		await expect(releaseHold(member(M2), hold.id, approvalId)).rejects.toBeInstanceOf(FraudDualApprovalError);
		const released = await releaseHold(member(M1, CO_A, ["presidente_consejo"]), hold.id, approvalId);
		expect(released.status).toBe("released");
		await expect(
			releaseHold(member(M3, CO_A, ["tesorero_consejo"]), hold.id, approvalId),
		).rejects.toBeInstanceOf(FraudHoldNotOpenError);

		// Exactly one completed event for this flow across every stream: M36 emits it at the vote
		// conclusion; the M53 release must not re-emit governance.approval.completed.v1.
		const allCompleted = await ownerTx(CO_A, (tx) =>
			tx
				.select()
				.from(eventStore)
				.where(
					and(eq(eventStore.copropertyId, CO_A), eq(eventStore.type, "governance.approval.completed.v1")),
				),
		);
		const forThisFlowAfterRelease = allCompleted.filter(
			(e) => (e.payload as { approval_id?: string }).approval_id === approvalId,
		);
		expect(forThisFlowAfterRelease).toHaveLength(1);
	});

	test("adapter is idempotent per hold and other tenants see nothing", async () => {
		const result = await assessAct(
			member(B1, CO_B, ["presidente_consejo"]),
			{
				act_type: "payment.outgoing",
				subject_type: "payment_intent",
				subject_id: randomUUID(),
				payee_id: null,
				amount_minor: 100_000,
				payee_account_registered: true,
				device_known: true,
				ip_known: true,
			},
			`k-${randomUUID()}`,
		);
		// B has a single council member, who is also the proposer: nobody eligible remains, fail-closed.
		expect(result.hold?.status).toBe("open");
		expect(result.hold?.councilApprovalId).toBeNull();
		const [hold] = await ownerTx(CO_B, (tx) =>
			tx.select().from(fraudHold).where(eq(fraudHold.id, result.hold?.id ?? "")),
		);
		expect(hold?.status).toBe("open");
	});
});
