// G-TENANT criterion 5, M26: A→B probes for the insurance tables (migration 0112).
// The harness (cross-tenant-probe.ts) seeds one row per coproperty through the owner, then runs read, INSERT, UPDATE
// and DELETE checks as tenant A against B's rows. Each child probe seeds its own parent policy (and claim/document
// where the composite FK demands it) inside the same coproperty.
// insurance_claim_payment is append-only (trigger refuses UPDATE/DELETE for every role), so its cleanup truncates
// the table, the same pattern as work_task_event in cross-tenant-probes-g3.test.ts.
// Needs TEST_DATABASE_URL. Fixture keys carry the prefix `cross-m26-` so cleanup removes only this file's rows.
import { describe, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import {
	documentAssets,
	documentFolders,
	insuranceApprovalUses,
	insuranceClaimDocuments,
	insuranceClaimPayments,
	insuranceClaims,
	insurancePolicies,
	insurancePolicyAlerts,
	insurancePolicyAssets,
	insuranceRiskItems,
} from "../db/schema.ts";
import { DEV_MANAGEMENT_COMPANY_ID } from "./dev-store.ts";
import { DB_TESTS, defineProbeSuite, parentOf, setParent, type Probe } from "./cross-tenant-probe.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;
type Tx = Parameters<Probe["parents"]>[0];
type Scope = Parameters<Probe["parents"]>[2];

async function seedPolicy(tx: Tx, co: string, kind: string, scope: Scope) {
	const id = randomUUID();
	setParent(scope, kind, co, id);
	await tx.insert(insurancePolicies).values({
		id,
		copropertyId: co,
		countryCode: "CO",
		insurerName: "cross-m26",
		policyNumber: `cross-m26-${randomUUID().slice(0, 8)}`,
		policyKind: "todo_riesgo",
		startDate: "2026-01-01",
		endDate: "2027-01-01",
		premiumMinor: 100,
		deductibleMinor: 10,
		currencyCode: "COP",
		createdBy: "cross-probe",
		idempotencyKey: `cross-m26-${id}`,
		requestHash: "a".repeat(64),
	});
	return id;
}

async function seedClaim(tx: Tx, co: string, kind: string, scope: Scope) {
	const policyId = await seedPolicy(tx, co, `${kind}Policy`, scope);
	const id = randomUUID();
	setParent(scope, kind, co, id);
	await tx.insert(insuranceClaims).values({
		id,
		copropertyId: co,
		countryCode: "CO",
		policyId,
		occurredOn: "2026-06-01",
		description: "cross-m26",
		amountClaimedMinor: 100,
		createdBy: "cross-probe",
		idempotencyKey: `cross-m26-${id}`,
		requestHash: "b".repeat(64),
	});
	return id;
}

async function cleanupInsurance(tx: Tx) {
	await tx.execute(sql`delete from insurance_approval_use where approval_id like 'cross-m26-%'`);
	await tx.execute(sql`delete from insurance_claim_document where created_by = 'cross-probe'`);
	await tx.execute(sql`truncate "insurance_claim_payment"`);
	await tx.execute(sql`delete from insurance_claim where idempotency_key like 'cross-m26-%'`);
	await tx.execute(sql`delete from insurance_policy_asset where created_by = 'cross-probe'`);
	await tx.execute(sql`delete from insurance_policy_alert where policy_id in (select id from insurance_policy where idempotency_key like 'cross-m26-%')`);
	await tx.execute(sql`delete from insurance_policy where idempotency_key like 'cross-m26-%'`);
	await tx.execute(sql`delete from insurance_risk_item where area = 'cross-m26'`);
}

const PROBES: Probe[] = [
	{
		table: "insurance_policy",
		parents: async () => {},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co) => {
			const id = randomUUID();
			await tx.insert(insurancePolicies).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				insurerName: "cross-m26",
				policyNumber: `cross-m26-${randomUUID().slice(0, 8)}`,
				policyKind: "todo_riesgo",
				startDate: "2026-01-01",
				endDate: "2027-01-01",
				premiumMinor: 100,
				deductibleMinor: 10,
				currencyCode: "COP",
				createdBy: "cross-probe",
				idempotencyKey: `cross-m26-${id}`,
				requestHash: "a".repeat(64),
			});
			return sql`id = ${id}::uuid`;
		},
		// status is in the column-level UPDATE grant (migration 0112), so the UPDATE reaches RLS and must change 0 rows.
		mutate: sql`status = 'cancelada', cancelled_on = '2026-06-01'`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_policy_asset",
		parents: async (tx, co, scope) => {
			await seedPolicy(tx, co, "assetPolicy", scope);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insurancePolicyAssets).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				policyId: parentOf(ctx.scope, "assetPolicy", co),
				assetId: randomUUID(),
				createdBy: "cross-probe",
			});
			return sql`id = ${id}::uuid`;
		},
		// gestiaph_app has SELECT/INSERT only here: the harness asserts the 42501 grant refusal.
		mutate: sql`created_by = 'cross-m26-moved'`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_policy_alert",
		parents: async (tx, co, scope) => {
			await seedPolicy(tx, co, "alertPolicy", scope);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insurancePolicyAlerts).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				policyId: parentOf(ctx.scope, "alertPolicy", co),
				thresholdDays: 30,
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`threshold_days = 60`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_claim",
		parents: async (tx, co, scope) => {
			await seedPolicy(tx, co, "claimPolicy", scope);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insuranceClaims).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				policyId: parentOf(ctx.scope, "claimPolicy", co),
				occurredOn: "2026-06-01",
				description: "cross-m26",
				amountClaimedMinor: 100,
				createdBy: "cross-probe",
				idempotencyKey: `cross-m26-${id}`,
				requestHash: "b".repeat(64),
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`insurer_status = 'closed'`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_claim_document",
		parents: async (tx, co, scope) => {
			await seedClaim(tx, co, "docClaim", scope);
			const folderId = randomUUID();
			await tx.insert(documentFolders).values({
				id: folderId,
				copropertyId: co,
				countryCode: "CO",
				category: "INS",
				name: `cross-m26-${randomUUID().slice(0, 8)}`,
			});
			const documentId = randomUUID();
			setParent(scope, "document", co, documentId);
			await tx.insert(documentAssets).values({
				id: documentId,
				copropertyId: co,
				countryCode: "CO",
				folderId,
				title: "cross-m26",
				createdBy: "cross-probe",
			});
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insuranceClaimDocuments).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				claimId: parentOf(ctx.scope, "docClaim", co),
				documentAssetId: parentOf(ctx.scope, "document", co),
				kind: "reclamacion",
				createdBy: "cross-probe",
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`kind = 'pago'`,
		cleanup: async (tx) => {
			await cleanupInsurance(tx);
			await tx.execute(sql`delete from document_asset where title = 'cross-m26'`);
			await tx.execute(sql`delete from document_folder where name like 'cross-m26-%'`);
		},
	},
	{
		table: "insurance_claim_payment",
		parents: async (tx, co, scope) => {
			await seedClaim(tx, co, "payClaim", scope);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insuranceClaimPayments).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				claimId: parentOf(ctx.scope, "payClaim", co),
				amountMinor: 50,
				cumulativeMinor: 50,
				createdBy: "cross-probe",
				idempotencyKey: `cross-m26-${id}`,
				requestHash: "c".repeat(64),
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`amount_minor = 51`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_risk_item",
		parents: async () => {},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co) => {
			const id = randomUUID();
			await tx.insert(insuranceRiskItems).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				area: "cross-m26",
				riskDescription: "cross-m26",
				probability: 2,
				impact: 3,
				score: 6,
				mitigationPlan: "cross-m26",
				reviewDueOn: "2027-01-01",
				ownerUserId: "cross-probe",
				createdBy: "cross-probe",
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`area = 'cross-m26-moved'`,
		cleanup: cleanupInsurance,
	},
	{
		table: "insurance_approval_use",
		parents: async (tx, co, scope) => {
			await seedPolicy(tx, co, "approvalPolicy", scope);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const id = randomUUID();
			await tx.insert(insuranceApprovalUses).values({
				id,
				copropertyId: co,
				countryCode: "CO",
				approvalId: `cross-m26-${id}`,
				purpose: "renewal",
				policyId: parentOf(ctx.scope, "approvalPolicy", co),
			});
			return sql`id = ${id}::uuid`;
		},
		mutate: sql`purpose = 'cancellation'`,
		cleanup: cleanupInsurance,
	},
];

// Under REQUIRE_DB a missing database is a failure, not a silent skip (same pattern as the M24 probes).
test("T-2 guard: TEST_DATABASE_URL is set where REQUIRE_DB is set (the M26 probes below must run)", () => {
	if (process.env.REQUIRE_DB && !DB_TESTS) {
		throw new Error("TEST_DATABASE_URL is required with REQUIRE_DB: the M26 cross-tenant probes must not skip");
	}
});

describe.skipIf(!DB_TESTS)("T-2: G-TENANT 5 (m26): tenant A never reads, writes or moves tenant B's insurance rows", () => {
	defineProbeSuite(PROBES, {
		tables: [
			"insurance_policy",
			"insurance_policy_asset",
			"insurance_policy_alert",
			"insurance_claim",
			"insurance_claim_document",
			"insurance_claim_payment",
			"insurance_risk_item",
			"insurance_approval_use",
		],
	});
});
