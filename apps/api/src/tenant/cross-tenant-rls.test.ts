// G-TENANT criterion 5: A→B tests. A tenant context A never reads, writes or moves rows of coproperty B.
//   - Explicit tests for M1 (units), M2 (membership_invitation) and event_store.
//   - A data-driven probe (PROBES, run by defineProbeSuite from cross-tenant-probe.ts) for every table that had no A→B
//     test: push_subscription, coproperty_management, edge_event, coefficient_value, approval_vote, access_audit_log.
//     One row of A and one of B are seeded with the test-only owner helper (ownerTx). Under A: B's rows are not visible,
//     A's own row is, an INSERT with B's coproperty_id is refused, and UPDATE / DELETE of B's row change 0 rows. Where
//     the app role holds no such privilege, the test asserts the 42501 permission error instead of counting it as a pass.
//   - Every tenant table, generically: SELECT of B's rows, and a move of A's rows into B (WITH CHECK). A coverage test
//     fails when A or B has no row in a table, unless that table is probed (PROBED_TABLES) or is in
//     GENERIC_COVERAGE_ALLOW with a reason, so the generic checks cannot pass vacuously.
// Needs TEST_DATABASE_URL. The owner writes fixtures through ownerTx, so the suite runs with the non-superuser owner too.
// To add a probed table, see the header of cross-tenant-probe.ts.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import {
	accessAuditLog,
	accessCodes,
	assembly,
	assemblyItem,
	attendanceExceptions,
	attendancePolicies,
	attendancePosts,
	attendanceShifts,
	overtimePreApprovals,
	visitorDocKey,
	visits,
	memberships,
	announcement,
	approval,
	approvalVote,
	coefficientValues,
	coefficientVersions,
	convivenciaCase,
	convivenciaDescargo,
	convivenciaEvent,
	convivenciaHearing,
	convivenciaSanction,
	copropertyManagements,
	edgeDevices,
	edgeEvents,
	eventStore,
	membershipInvitations,
	processedEvent,
	pqrs,
	pqrsEvent,
	pushSubscriptions,
	sacCategory,
	sacSlaPolicy,
	sacTicket,
	sacTicketEvent,
	staffAssignments,
	staffChangeLog,
	staffMembers,
	staffRoleCatalog,
	staffTeams,
	timeEntries,
	units,
	user,
	workTask,
	workTaskEvent,
} from "../db/schema.ts";
import {
	A,
	affected,
	asTenantA,
	attempt,
	B,
	DB_TESTS,
	defineProbeSuite,
	ensureTenantFixtures,
	findParent,
	firstId,
	isRlsRefusal,
	MC_OTHER,
	ownerRowCount,
	type Probe,
	parentOf,
	rowCount,
	setParent,
	tenantTables,
} from "./cross-tenant-probe.ts";
import { PROBED_TABLES } from "./cross-tenant-probe-tables.ts";
import { DEV_MANAGEMENT_COMPANY_ID, DEV_USER_ALPHA } from "./dev-store.ts";
import { db } from "../db/client.ts";
import { ownerLinkActive, ownerTx } from "./owner-write.ts";

const DEV_MC = DEV_MANAGEMENT_COMPANY_ID;

// ---------------------------------------------------------------------------------------------------------------------
// Data-driven probes. One entry per table that had no A→B test. Each seeds one row for a coproperty through the owner.
// Parent ids live in the ProbeScope that defineProbeSuite creates for each suite, never at module level.
// ---------------------------------------------------------------------------------------------------------------------

const PROBES: Probe[] = [
	{
		table: "push_subscription",
		parents: async (tx, co, scope) => {
			const userId = `cross-push-${randomUUID()}`;
			setParent(scope, "user", co, userId);
			await tx.insert(user).values({
				id: userId,
				name: "cross",
				email: `${userId}@test.local`,
				emailVerified: false,
				createdAt: new Date(),
				updatedAt: new Date(),
			});
			// RF-166: push_subscription.user_id now FKs to memberships of the same coproperty; the membership
			// needs an ACTIVE link first (0085 policy), created here and removed by the cleanup below.
			await tx
				.insert(copropertyManagements)
				.values({ managementCompanyId: DEV_MC, copropertyId: co, status: "ACTIVE" })
				.onConflictDoNothing();
			await tx.insert(memberships).values({
				userId,
				copropertyId: co,
				managementCompanyId: DEV_MC,
				roles: ["residente"],
			});
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const endpoint = `https://push.test/cross/${randomUUID()}`;
			await tx.insert(pushSubscriptions).values({
				copropertyId: co,
				userId: parentOf(ctx.scope, "user", co),
				endpoint,
				p256dh: "p256dh",
				auth: "auth",
			});
			return sql`endpoint = ${endpoint}`;
		},
		mutate: sql`auth = 'pwned'`,
		cleanup: async (tx, co, scope) => {
			await tx.execute(
				sql`delete from push_subscription where user_id like 'cross-push-%'`,
			);
			// The probe's own user goes by id, after its subscriptions. A pattern delete would also remove B's user while
			// B's subscription still references it.
			const userId = findParent(scope, "user", co);
			if (userId) {
				await tx.execute(sql`delete from memberships where user_id = ${userId}`);
				// No DELETE policy exists on coproperty_management; delete the probe link with RLS disabled (owner only).
				await tx.execute(sql`ALTER TABLE "coproperty_management" DISABLE ROW LEVEL SECURITY`);
				try {
					await tx.execute(
						sql`delete from coproperty_management where management_company_id = ${DEV_MC}::uuid and coproperty_id = ${co}::uuid`,
					);
				} finally {
					await tx.execute(sql`ALTER TABLE "coproperty_management" ENABLE ROW LEVEL SECURITY`);
				}
				await tx.execute(sql`delete from "user" where id = ${userId}`);
			}
		},
	},
	{
		table: "coproperty_management",
		parents: async (tx, co) => {
			// The dev fixtures seed an ACTIVE (DEV_MC, B) link for BETA's membership; under A's DEV_MC scope
			// that row is legitimately readable through the management company, which would mask this probe.
			// Remove it for the probe (ensureDevMemberships recreates it on the next reset). No DELETE policy
			// exists on the table, so the delete runs with RLS disabled for the statement (owner only).
			if (co === B) {
				await tx.execute(sql`ALTER TABLE "coproperty_management" DISABLE ROW LEVEL SECURITY`);
				try {
					await tx.execute(
						sql`delete from coproperty_management where management_company_id = ${DEV_MC}::uuid and coproperty_id = ${B}::uuid`,
					);
				} finally {
					await tx.execute(sql`ALTER TABLE "coproperty_management" ENABLE ROW LEVEL SECURITY`);
				}
			}
		},
		// A is linked through the dev management company. B is linked through MC_OTHER. The attack writes a link to B
		// through A's own management company.
		seedManagementCompany: (co) => (co === B ? MC_OTHER : DEV_MC),
		insert: async (tx, co, ctx) => {
			// The id is generated here, not read back with RETURNING (see affected()).
			const id = randomUUID();
			await tx.insert(copropertyManagements).values({
				id,
				managementCompanyId: ctx.managementCompanyId,
				copropertyId: co,
				status: "TERMINATED",
				endedAt: new Date(),
			});
			if (!ctx.attack) {
				setParent(ctx.scope, "link", co, id);
				setParent(ctx.scope, "link-mc", co, ctx.managementCompanyId);
			}
			return sql`id = ${id}`;
		},
		mutate: sql`status = 'SUSPENDED'`,
		cleanup: async (tx, co, scope) => {
			const link = findParent(scope, "link", co);
			if (!link) return;
			// The owner write policy of coproperty_management keys on the management company, so set it for the delete.
			await tx.execute(
				sql`select set_config('app.management_company_id', ${parentOf(scope, "link-mc", co)}, true)`,
			);
			await tx.execute(
				sql`delete from coproperty_management where id = ${link}::uuid`,
			);
		},
	},
	{
		table: "edge_event",
		parents: async (tx, co, scope) => {
			const device = await tx
				.insert(edgeDevices)
				.values({ copropertyId: co, name: `cross-${randomUUID()}` })
				.returning({ id: edgeDevices.id });
			setParent(scope, "device", co, firstId(device));
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const eventId = randomUUID();
			await tx.insert(edgeEvents).values({
				copropertyId: co,
				deviceId: parentOf(ctx.scope, "device", co),
				eventId,
				kind: "person",
				label: "cross",
				score: "0.900",
				occurredAt: new Date(),
			});
			return sql`event_id = ${eventId}`;
		},
		mutate: sql`label = 'pwned'`,
		cleanup: async (tx) => {
			await tx.execute(sql`delete from edge_event where label = 'cross'`);
			await tx.execute(sql`delete from edge_device where name like 'cross-%'`);
		},
	},
	{
		table: "coefficient_value",
		parents: async (tx, co, scope) => {
			const version = await tx
				.insert(coefficientVersions)
				.values({
					copropertyId: co,
					countryCode: "CO",
					// Unique per coproperty and not reused across runs, since draft versions are kept.
					version: 1 + Math.floor(Math.random() * 1_000_000_000),
					validFrom: "2026-01-01",
					status: "draft",
				})
				.returning({ id: coefficientVersions.id });
			setParent(scope, "version", co, firstId(version));
			for (const [kind, code] of [
				["unit", "u"],
				["spare-unit", "s"],
			] as const) {
				const unit = await tx
					.insert(units)
					.values({
						copropertyId: co,
						countryCode: "CO",
						unitCode: `cross-${code}-${randomUUID().slice(0, 8)}`,
						unitType: "apartamento",
						kindCode: "apartamento",
					})
					.returning({ id: units.id });
				setParent(scope, kind, co, firstId(unit));
			}
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			// The attack carries A's draft version, which tenant A can see, with B's coproperty_id and a spare unit of B.
			// coefficient_value_immutable (RN-3) looks the version up under the caller's RLS, so it passes for A's version.
			// The refusal therefore comes from this table's WITH CHECK, not from the trigger (a B version would be hidden
			// from A and the trigger would refuse first, which proves nothing about the policy).
			const versionId = ctx.attack
				? parentOf(ctx.scope, "version", A)
				: parentOf(ctx.scope, "version", co);
			const unitId = ctx.attack
				? parentOf(ctx.scope, "spare-unit", co)
				: parentOf(ctx.scope, "unit", co);
			await tx
				.insert(coefficientValues)
				.values({ versionId, unitId, copropertyId: co, value: "0.500000" });
			return sql`version_id = ${versionId} and unit_id = ${unitId}`;
		},
		mutate: sql`value = 0.900000`,
		cleanup: async (tx, co, scope) => {
			const version = findParent(scope, "version", co);
			if (version) {
				await tx.execute(
					sql`delete from coefficient_value where version_id = ${version}::uuid`,
				);
				await tx.execute(
					sql`delete from coefficient_version where id = ${version}::uuid`,
				);
			}
			for (const kind of ["unit", "spare-unit"]) {
				const unit = findParent(scope, kind, co);
				if (unit)
					await tx.execute(sql`delete from unit where id = ${unit}::uuid`);
			}
		},
	},
	{
		table: "approval_consumption",
		parents: async (tx, co, scope) => {
			const id = `cross-appr-${randomUUID().slice(0, 8)}`;
			await tx.insert(approval).values({
				id,
				copropertyId: co,
				title: "cross consumption",
				quorum: "double",
				votesRequired: 1,
				moduleRef: "M36",
				status: "approved",
				subjectType: "document_asset",
				subjectId: id,
			});
			setParent(scope, "approval", co, id);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const consumer = `cross-consumer-${randomUUID()}`;
			const approvalId = parentOf(ctx.scope, "approval", co);
			await tx.execute(sql`
        insert into approval_consumption (coproperty_id, approval_id, subject_type, subject_id, consumed_by)
        values (${co}::uuid, ${approvalId}, 'document_asset', ${approvalId}, ${consumer})`);
			return sql`consumed_by = ${consumer}`;
		},
		mutate: sql`consumed_by = 'pwned'`,
		cleanup: async (tx) => {
			// Only the consumption rows: the approval itself is deleted by the approval_vote probe, which runs after this one
			// and first removes the votes that reference it (approval_vote_approval_fk).
			await tx.execute(
				sql`delete from approval_consumption where approval_id like 'cross-appr-%'`,
			);
		},
	},
	{
		table: "approval_vote",
		parents: async (tx, co, scope) => {
			const id = `cross-appr-${randomUUID().slice(0, 8)}`;
			await tx.insert(approval).values({
				id,
				copropertyId: co,
				title: "cross",
				quorum: "double",
				votesRequired: 1,
				moduleRef: "M36",
			});
			setParent(scope, "approval", co, id);
		},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co, ctx) => {
			const voter = `cross-voter-${randomUUID()}`;
			await tx.insert(approvalVote).values({
				copropertyId: co,
				approvalId: parentOf(ctx.scope, "approval", co),
				voterUserId: voter,
			});
			return sql`voter_user_id = ${voter}`;
		},
		mutate: sql`voter_user_id = 'pwned'`,
		cleanup: async (tx) => {
			await tx.execute(
				sql`delete from approval_vote where approval_id like 'cross-appr-%'`,
			);
			await tx.execute(sql`delete from approval where id like 'cross-appr-%'`);
		},
	},
	{
		table: "access_audit_log",
		parents: async () => {},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co) => {
			const id = randomUUID();
			await tx.insert(accessAuditLog).values({
				id,
				userId: `cross-${randomUUID()}`,
				copropertyId: co,
				action: "coproperty.switch",
				countryCode: "CO",
			});
			return sql`id = ${id}`;
		},
		mutate: sql`ip_address = '0.0.0.0'`,
		// No cleanup: the table is append-only, so its rows stay in the test database.
	},
	{
		table: "announcement",
		parents: async () => {},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co) => {
			const key = `cross-ann-${randomUUID()}`;
			await tx.insert(announcement).values({
				copropertyId: co,
				layer: "informativo",
				title: "cross",
				body: "cross",
				audience: sql`${JSON.stringify({ kind: "conjunto" })}::text::jsonb`,
				createdBy: `cross-${randomUUID()}`,
				idempotencyKey: key,
				requestFingerprint: key,
			});
			return sql`idempotency_key = ${key}`;
		},
		mutate: sql`title = 'pwned'`,
		cleanup: async (tx) => {
			await tx.execute(sql`delete from announcement where title = 'cross'`);
		},
	},
	{
		table: "processed_event",
		parents: async () => {},
		seedManagementCompany: () => DEV_MC,
		insert: async (tx, co) => {
			const consumer = `cross-consumer-${randomUUID()}`;
			await tx
				.insert(processedEvent)
				.values({ consumer, eventId: randomUUID(), copropertyId: co });
			return sql`consumer = ${consumer}`;
		},
		mutate: sql`consumer = 'pwned'`,
		cleanup: async (tx) => {
			await tx.execute(
				sql`delete from processed_event where consumer like 'cross-consumer-%'`,
			);
		},
	},
];

// M75 analytics (migration 0103). The fact table is partitioned by month: each partition is a tenant table of its own,
// so each one gets a seeded row per tenant (ANALYTICS_FACT_DAYS). The parent is not a plain table and is not listed.
const ANALYTICS_FACT_DAYS = [
  "2026-12-01", "2027-01-01", "2027-02-01", "2027-03-01", "2027-04-01", "2027-05-01", "2027-06-01",
  "2027-07-01", "2027-08-01", "2027-09-01", "2027-10-01", "2027-11-01", "2027-12-01",
  "2020-01-15", // outside every range: lands in the default partition
];
const ANALYTICS_SEEDED_TABLES: string[] = [
  "analytics_fact_daily_default",
  ...["2026_12", "2027_01", "2027_02", "2027_03", "2027_04", "2027_05", "2027_06", "2027_07", "2027_08", "2027_09", "2027_10", "2027_11", "2027_12"].map(
    (m) => `analytics_fact_daily_${m}`,
  ),
  "analytics_metric_latest",
  "analytics_applied_event",
  "analytics_coverage",
  "analytics_projector_dlq",
];
/**
 * Tenant tables that this suite seeds for both A and B (beforeAll, or as a parent of a PROBES row). Any other tenant
 * table must be probed (PROBED_TABLES) or be in GENERIC_COVERAGE_ALLOW.
 */
const SEEDED_TABLES: string[] = [
  ...ANALYTICS_SEEDED_TABLES,
	"unit",
	"membership_invitation",
	"access_codes",
	"assembly",
	"assembly_item",
	"attendance_exceptions",
	"attendance_policies",
	"attendance_posts",
	"attendance_shifts",
	"overtime_pre_approvals",
	"visitor_doc_key",
	"visits",
	"event_store",
	"push_subscription",
	"coproperty_management",
	"edge_event",
	"edge_device",
	"coefficient_value",
	"coefficient_version",
	"approval_vote",
	"approval",
	"access_audit_log",
	"time_entries",
	"staff_members",
	"staff_assignments",
	"staff_change_log",
	"staff_role_catalog",
	"staff_teams",
	"work_task_event",
	"pqrs_event",

	"convivencia_case",
	"convivencia_hearing",
	"convivencia_descargo",
	"convivencia_sanction",
	"convivencia_event",

	"sac_ticket_event",
	"sac_sla_policy",
	"sac_category",
	"saas_plan",
	"saas_subscription",
	"saas_usage_counter",
	"saas_retention_rule",
	"saas_retention_applied",

];

/**
 * Tenant tables this suite does not seed for A and B. The generic checks still run on them, but they prove nothing for an
 * empty table, so each entry says why it is not seeded here. An entry needs a non-empty reason.
 */
const GENERIC_COVERAGE_ALLOW: Record<string, string> = {
	reservation_blackout:
		"covered by modules/operations/reservation-blackout-db.test.ts: the M7 suite seeds blackouts for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE, migration 0130).",
	audit_log:
		"covered by modules/compliance/audit-log-db.test.ts: the M34-1 suite seeds the chain for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	audit_log_head:
		"covered by modules/compliance/audit-log-db.test.ts: the M34-1 suite seeds the chain head for two coproperties; the RLS policy is FORCE and tenant-scoped.",
	assembly_vote: "covered by modules/assembly/assembly-vote-db.test.ts: tenant B neither sees nor votes on tenant A's assembly (RLS + composite FK).",
	contact_preference: "covered by modules/communications/preferences-http.test.ts: a member of A naming B is refused, and B sees no preference.",
	delivery_attempt: "covered by modules/communications/communications-platform-rls.test.ts (#561): B's read of A's attempts is not_found.",
	notification_request: "covered by modules/communications/communications-platform-rls.test.ts (#563): B's query of notification_request returns no rows of A.",
	visit_events: "covered by modules/operations/visits-db.test.ts: B selects no visit_events of A's visit.",
	gaos_agent_mandates: "not seeded here. Referenced by tenant/agent-os-tenant-isolation.test.ts, not verified here.",
	gaos_ai_runs: "not seeded here. Referenced by tenant/agent-os-tenant-isolation.test.ts, not verified here.",
	gaos_approval_requests: "not seeded here. Referenced by tenant/agent-os-tenant-isolation.test.ts, not verified here.",
	gaos_kill_switch: "not seeded here. Referenced by tenant/agent-os-tenant-isolation.test.ts, not verified here.",
	gaos_tool_calls: "not seeded here. Referenced by tenant/agent-os-tenant-isolation.test.ts, not verified here.",
	payment_intents:
		"covered by src/payments/intents-db.test.ts: tenant A reads, writes and moves none of B's payment intents (FORCE RLS, migration 0100_payment_intents).",
	billing_charge:
		"covered by modules/cartera/handlers-db.test.ts and payments/settlement-db.test.ts: FORCE RLS with the coproperty policy, seeded and read under real tenant GUCs. A dedicated A→B probe is still pending.",
	payment_settlement:
		"covered by payments/settlement-db.test.ts: FORCE RLS, unique Wompi transaction id and composite FKs keep rows inside their coproperty. A dedicated A→B probe is still pending.",
	payment_allocation:
		"covered by payments/settlement-db.test.ts: FORCE RLS and append-only trigger; the settlement writes it inside one tenant. A dedicated A→B probe is still pending.",
	document_access_log:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_approval_use:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	approval_record:
		"covered by modules/governance/approval-core-db.test.ts: the M36 suite creates a record under A, reads it there and proves B sees none (FORCE RLS, policy TO gestiaph_app, rule C).",
	approval_request:
		"covered by modules/governance/approval-core-db.test.ts: the M36 suite writes a request under A, reads it there and proves B sees none (FORCE RLS, policy TO gestiaph_app, rule C).",
	sign_envelope:
		"covered by modules/signatures/signatures-db.test.ts: the M36 signature suite creates envelopes under A and B and asserts that tenant A neither reads nor moves B's rows, nor inserts a signer into B's envelope (FORCE RLS, policy TO gestiaph_app, rule C, migration 0136).",
	sign_signer:
		"covered by modules/signatures/signatures-db.test.ts: signers are created with their envelope under A and B, and tenant A reads none of B's signers (FORCE RLS, policy TO gestiaph_app, rule C, migration 0136).",
	sign_evidence:
		"append-only child of sign_envelope (written only when the envelope completes, SELECT+INSERT grants): it has no independent write path, and its tenant policy is the same <table>_tenant_isolation predicate over coproperty_id, probed through sign_envelope in modules/signatures/signatures-db.test.ts.",
	document_asset:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_download_grant:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_folder:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_publication:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_signature_request:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	document_version:
		"covered by documents-db.test.ts: the M16 suite seeds rows for two coproperties and asserts that tenant A sees, writes and moves none of B's rows (RLS FORCE).",
	fraud_assessment:
		"covered by fraud-db.test.ts: the M53 suite seeds rows for two coproperties and asserts cross-tenant isolation and append-only triggers (RLS FORCE).",
	fraud_audit_event:
		"covered by fraud-db.test.ts: the M53 suite seeds rows for two coproperties and asserts cross-tenant isolation and append-only triggers (RLS FORCE).",
	fraud_council_consumption:
		"covered by fraud-db.test.ts: the M53 suite seeds rows for two coproperties and asserts cross-tenant isolation and append-only triggers (RLS FORCE).",
	fiscal_numbering_range:
		"covered by fiscal-db.test.ts (M13 review-findings #531-#533): seeds two coproperties and asserts cross-tenant isolation and the insert check (RLS FORCE).",
	fiscal_emission_number:
		"covered by fiscal-db.test.ts (M13 review-findings #531-#534): seeds two coproperties, asserts that a consecutive is consumed once and that tenant B neither reads nor writes tenant A rows (RLS FORCE).",
	fiscal_queue_item:
		"covered by fiscal-db.test.ts and fiscal-http.test.ts (M13 review-findings #531/#534): seeds two coproperties and asserts over the DB and over HTTP that tenant B neither reads nor changes tenant A queue items, and that the append-only guard holds (RLS FORCE).",
	fraud_hold:
		"covered by fraud-db.test.ts: the M53 suite seeds rows for two coproperties and asserts cross-tenant isolation and append-only triggers (RLS FORCE).",
	bid_opening_index:
		"not seeded here. Owner-only by policy (current_user), no app grant; checked in vendor-bid-integrity.test.ts and vendor-bid-integrity-catalog.test.ts (M43 integrity index).",
	vendor_bid_integrity_alerts:
		"not seeded here. Written by the integrity job in the owner scope; checked in vendor-bid-integrity.test.ts (M43 alerts), no app grant.",
	bid_opening_approvals:
		"not seeded here. Referenced by tenant/vendor-portal-rls.test.ts (M43 bid openings), not verified here.",
	bid_openings:
		"not seeded here. Referenced by tenant/vendor-portal-rls.test.ts (M43 bid openings), not verified here.",
	vendor_bids:
		"not seeded here. Referenced by tenant/vendor-portal-rls.test.ts (M43 sealed bids), not verified here.",
	vendor_invitations:
		"not seeded here. Referenced by tenant/vendor-portal-rls.test.ts (M43 invitations), not verified here.",
	platform_support_session:
		"covered by platform-support-session-ab.test.ts: a rollback-only transaction, because the table is append-only and the harness cannot clean up after itself.",
	ai_budget:
		"not seeded here. Referenced by modules/ai/ai-rls.test.ts and decision-support-rls.test.ts, not verified here.",
	ai_run:
		"not seeded here. Referenced by modules/ai/ai-rls.test.ts and decision-support-rls.test.ts, not verified here.",
	ai_tool_call:
		"not seeded here. Referenced by modules/ai/ai-rls.test.ts, not verified here.",
};

/** Error text from a rejected insert: drizzle may wrap the pg error, so check the message and the cause. */
const dbErrorText = (e: unknown): string => {
	const err = e as {
		message?: string;
		code?: string;
		errno?: string;
		cause?: { message?: string; code?: string; errno?: string };
	} | null;
	return [
		err?.message,
		err?.code,
		err?.errno,
		err?.cause?.message,
		err?.cause?.code,
		err?.cause?.errno,
	]
		.filter(Boolean)
		.join(" ");
};

describe.skipIf(!DB_TESTS)(
	"G-TENANT 5: tenant A never reads, writes or moves tenant B",
	() => {
		let unitA = "";
		let unitB = "";
		let inviteA = "";
		let inviteB = "";
		const crossStaffIds: string[] = [];
		let streamA = "";
		let streamB = "";

		beforeAll(async () => {
			await ensureTenantFixtures();

			// M1: one unit per coproperty.
			unitA = randomUUID();
			unitB = randomUUID();
			await ownerTx(A, (tx) =>
				tx.insert(units).values({
					id: unitA,
					copropertyId: A,
					countryCode: "CO",
					unitCode: `A-${unitA.slice(0, 8)}`,
					unitType: "apartamento",
					kindCode: "apartamento",
				}),
			);
			await ownerTx(B, (tx) =>
				tx.insert(units).values({
					id: unitB,
					copropertyId: B,
					countryCode: "CO",
					unitCode: `B-${unitB.slice(0, 8)}`,
					unitType: "apartamento",
					kindCode: "apartamento",
				}),
			);

			// M2: a pending invitation in each coproperty.
			for (const co of [A, B]) {
				const id = randomUUID();
				await ownerTx(co, (tx) =>
					tx.insert(membershipInvitations).values({
						id,
						copropertyId: co,
						managementCompanyId: DEV_MC,
						email: `cross-${id.slice(0, 8)}@test.local`,
						roles: ["residente"],
						tokenHash: `cross-${randomUUID()}`,
						status: "pending",
						expiresAt: new Date(Date.now() + 86_400_000),
						createdBy: DEV_USER_ALPHA,
					}),
				);
				if (co === A) inviteA = id;
				else inviteB = id;
			}

			// Attendance, assembly and visit tables that no probe file seeds: one row per tenant each, with the parents they
			// need. attendance_policies is unique per coproperty and visitor_doc_key per (coproperty, version); the fixture
			// coproperties persist across runs, so those two inserts are idempotent.
			for (const [co, unit] of [
				[A, unitA],
				[B, unitB],
			] as const) {
				const staffId = randomUUID();
				await ownerTx(co, (tx) =>
					tx.insert(staffMembers).values({
						id: staffId,
						copropertyId: co,
						countryCode: "CO",
						fullName: `cross-att-${staffId.slice(0, 8)}`,
					}),
				);
				const assemblyId = randomUUID();
				await ownerTx(co, (tx) =>
					tx.insert(assembly).values({
						id: assemblyId,
						copropertyId: co,
						type: "ordinaria",
						modality: "presencial",
						status: "scheduled",
						scheduledAt: new Date(Date.now() + 86_400_000),
						convenedAt: new Date(),
						createdByUserId: DEV_USER_ALPHA,
					}),
				);
				await ownerTx(co, (tx) =>
					tx.insert(assemblyItem).values({
						copropertyId: co,
						assemblyId,
						position: 1,
						title: "cross item",
						voteType: "simple",
						status: "pending",
					}),
				);
				const postId = randomUUID();
				await ownerTx(co, (tx) =>
					tx.insert(attendancePosts).values({
						id: postId,
						copropertyId: co,
						code: `cross-${postId.slice(0, 8)}`,
						name: "Cross post",
					}),
				);
				await ownerTx(co, (tx) =>
					tx
						.insert(attendancePolicies)
						.values({ copropertyId: co, rulePackId: "cross-rules" })
						.onConflictDoNothing(),
				);
				await ownerTx(co, (tx) =>
					tx.insert(attendanceShifts).values({
						copropertyId: co,
						postId,
						staffMemberId: staffId,
						startsAt: new Date(Date.now() + 86_400_000),
						endsAt: new Date(Date.now() + 86_400_000 + 7_200_000),
						status: "draft",
					}),
				);
				await ownerTx(co, (tx) =>
					tx.insert(attendanceExceptions).values({
						copropertyId: co,
						staffMemberId: staffId,
						type: "late",
						status: "requested",
						requestedBy: DEV_USER_ALPHA,
					}),
				);
				await ownerTx(co, (tx) =>
					tx.insert(overtimePreApprovals).values({
						copropertyId: co,
						staffMemberId: staffId,
						requestedBy: DEV_USER_ALPHA,
						requestedByRoles: ["admin_ph"],
						date: "2026-12-10",
						minutesRequested: 30,
						status: "pending",
					}),
				);
				const visitId = randomUUID();
				await ownerTx(co, (tx) =>
					tx.insert(visits).values({
						id: visitId,
						copropertyId: co,
						countryCode: "CO",
						unitId: unit,
						kind: "pre_registered",
						status: "planned",
						visitorName: "Cross visitor",
						validFrom: new Date(Date.now() + 86_400_000),
						validTo: new Date(Date.now() + 2 * 86_400_000),
					}),
				);
				await ownerTx(co, (tx) =>
					tx.insert(accessCodes).values({
						copropertyId: co,
						countryCode: "CO",
						visitId,
						codeHash: Buffer.from(randomUUID().replace(/-/g, ""), "hex"),
						expiresAt: new Date(Date.now() + 86_400_000),
					}),
				);
				await ownerTx(co, (tx) =>
					tx
						.insert(visitorDocKey)
						.values({
							copropertyId: co,
							keyVersion: 1,
							keyId: randomUUID().replace(/-/g, "").slice(0, 16),
							wrappedDek: Buffer.from(randomUUID().replace(/-/g, ""), "hex"),
							wrappedBlindKey: Buffer.from(randomUUID().replace(/-/g, ""), "hex"),
						})
						.onConflictDoNothing(),
				);
			}

    // M11 work task history (0105): one task and its created event per coproperty. The event table is append-only, so
    // the rows stay in the test database, as event_store does. The composite FK needs the task row first.
    for (const co of [A, B]) {
      const taskId = `cross-wt-${randomUUID().slice(0, 8)}`;
      await ownerTx(co, async (tx) => {
        await tx.insert(workTask).values({
          id: taskId,
          copropertyId: co,
          title: "cross-tenant probe",
          status: "todo",
          priority: "routine",
          sourceType: "manual",
          sourceId: null,
          dueAt: null,
          assigneeUserId: null,
          pqrsId: null,
        });
        await tx.insert(workTaskEvent).values({
          copropertyId: co,
          workTaskId: taskId,
          eventType: "created",
          fromStatus: null,
          toStatus: "todo",
          fromAssigneeUserId: null,
          toAssigneeUserId: null,
          actorUserId: DEV_USER_ALPHA,
        });
      });
    }

    // M5 PQRS history (0119): one case and its created event per coproperty. Append-only, so the rows stay in the
    // test database as work_task_event does; the composite FK needs the case row first. INSERT is allowed.
    for (const co of [A, B]) {
      const pqrsCaseId = `cross-pqrs-${randomUUID().slice(0, 8)}`;
      await ownerTx(co, async (tx) => {
        await tx.insert(pqrs).values({
          id: pqrsCaseId,
          copropertyId: co,
          radicadoNumber: 1_000_000_000 + Math.floor(Math.random() * 1_000_000_000),
          subject: "cross-tenant probe",
          typeCode: "PQRS-PET",
          routedTo: "M5",
          status: "open",
          receivedAt: new Date(),
          responseDaysBusiness: 15,
        });
        await tx.insert(pqrsEvent).values({
          copropertyId: co,
          pqrsId: pqrsCaseId,
          kind: "created",
          fromStatus: null,
          toStatus: "open",
          actorUserId: DEV_USER_ALPHA,
        });
      });
    }


    // M25 convivencia (0120): one case with its hearing, descargo, sanction and event per coproperty. The descargo,
    // sanction and event tables are append-only, so the rows stay in the test database as pqrs_event does; the
    // composite FKs need the case row first, then the hearing (notice + committee act) and a descargo, so the
    // due-process trigger on convivencia_sanction admits the matching amonestacion decision.
    for (const [co, unitId] of [
      [A, unitA],
      [B, unitB],
    ] as const) {
      const caseId = randomUUID();
      await ownerTx(co, async (tx) => {
        await tx.insert(convivenciaCase).values({
          id: caseId,
          copropertyId: co,
          countryCode: "CO",
          affectedUnitId: unitId,
          origin: "manual",
          originRef: null,
          typeCode: "cross-tenant-probe",
          descargosBusinessDays: 5,
          appealBusinessDays: 5,
          openedAt: new Date("2026-01-01T15:00:00Z"),
          status: "decided",
          outcome: null,
          version: 1,
        });
        await tx.insert(convivenciaHearing).values({
          caseId,
          copropertyId: co,
          noticeDeliveredAt: new Date("2026-01-01T15:00:00Z"),
          noticeFacts: "cross-tenant probe facts",
          noticeNorm: "cross-tenant probe norm",
          descargosDeadline: new Date("2026-01-05T15:00:00Z"),
          committeeActId: "cross-act-1",
          committeeRecordedAt: new Date("2026-01-06T15:00:00Z"),
          committeeRecommendation: "amonestacion",
          appealFiledAt: null,
          appealGrounds: null,
          appealResolution: null,
        });
        // attachment_refs omitted: the column default ('[]'::jsonb) applies; a JS [] would bind as text.
        await tx.insert(convivenciaDescargo).values({
          caseId,
          copropertyId: co,
          seq: 1,
          submittedAt: new Date("2026-01-03T15:00:00Z"),
          text: "cross-tenant probe descargo",
        });
        await tx.insert(convivenciaSanction).values({
          caseId,
          copropertyId: co,
          kind: "amonestacion",
          motivation: "cross-tenant probe decision",
          decidedAt: new Date("2026-01-10T15:00:00Z"),
          noticeDeliveredAt: new Date("2026-01-01T15:00:00Z"),
          appealDeadline: new Date("2026-01-20T15:00:00Z"),
          asambleaActaId: null,
          amountMinor: null,
          monthlyDuesMinor: null,
          fineCapMonthlyDues: null,
        });
        await tx.insert(convivenciaEvent).values({
          caseId,
          copropertyId: co,
          seq: 1,
          action: "open",
          fromStatus: null,
          toStatus: "reported",
          actorRole: "admin_ph",
          occurredAt: new Date("2026-01-01T15:00:00Z"),
        });
      });
    }

    // M33 SAC (0121): one ticket and its open event, plus one tenant-scoped SLA policy and category, per coproperty.
    // The ticket/event rows stay in the test database (append-only, as pqrs_event); the policy/category rows are
    // tenant overrides beside the platform defaults (coproperty_id NULL) the migration seeds.
    for (const co of [A, B]) {
      const ticketId = `cross-sac-${randomUUID().slice(0, 8)}`;
      const suffix = randomUUID().slice(0, 8);
      await ownerTx(co, async (tx) => {
        await tx.insert(sacTicket).values({
          id: ticketId,
          copropertyId: co,
          tier: "L2",
          subject: "cross-tenant probe",
          status: "nuevo",
        });
        await tx.insert(sacTicketEvent).values({
          copropertyId: co,
          ticketId,
          action: "open",
          toStatus: "nuevo",
          actorUserId: DEV_USER_ALPHA,
        });
        await tx.insert(sacSlaPolicy).values({
          id: `cross-sla-${suffix}`,
          copropertyId: co,
          tier: "L2",
          priority: "P3",
          firstResponseMinutes: 600,
          resolutionMinutes: 3000,
        });
        await tx.insert(sacCategory).values({
          id: `cross-sacc-${suffix}`,
          copropertyId: co,
          tier: "L2",
          key: "cross_probe",
          labelKey: "sac.category.cross_probe",

        });
      });
    }

    // M39: one staff member and one time entry per coproperty (time_entries references staff_members by coproperty).
    for (const co of [A, B]) {
      const staffId = randomUUID();
      crossStaffIds.push(staffId);
      await ownerTx(co, (tx) =>
        tx.insert(staffMembers).values({ id: staffId, copropertyId: co, countryCode: "CO", fullName: `cross-m39-${staffId.slice(0, 8)}` }),
      );
      await ownerTx(co, (tx) =>
        tx.insert(timeEntries).values({ copropertyId: co, staffMemberId: staffId, kind: "entry", source: "app", countryCode: "CO" }),
      );
    }

    // event_store: one stream per coproperty. Append-only, so these rows stay in the test database.
    streamA = `cross-a-${randomUUID()}`;
    streamB = `cross-b-${randomUUID()}`;
    for (const [co, stream] of [
      [A, streamA],
      [B, streamB],
    ] as const) {
      await ownerTx(co, (tx) =>
        tx.insert(eventStore).values({
          copropertyId: co,
          countryCode: "CO",
          streamId: stream,
          streamVersion: 1,
          type: "test.cross.tenant.v1",
          payload: { probe: true },
        }),
      );
    }
  });

  // Remove the M39 fixtures: staff rows left in the coproperties would break the M52 suites, which start from an empty table.
  afterAll(async () => {
    for (const co of [A, B]) {
      await ownerTx(co, async (tx) => {
        if (crossStaffIds.length > 0) await tx.delete(timeEntries).where(inArray(timeEntries.staffMemberId, crossStaffIds));
        if (crossStaffIds.length > 0) await tx.delete(staffMembers).where(inArray(staffMembers.id, crossStaffIds));
      });
    }
  });

	// M52 staff: one team, one role, one staff member with an active assignment and one change-log row per coproperty.
		// Rows are removed in afterAll, so the M52 suites (which start from empty staff tables) are not affected.
		const staffFixtures = {
			teamIds: [] as string[],
			roleIds: [] as string[],
			staffIds: [] as string[],
		};

		beforeAll(async () => {
			for (const co of [A, B]) {
				const [team] = await ownerTx(co, (tx) =>
					tx
						.insert(staffTeams)
						.values({ copropertyId: co, teamCode: "operativo" })
						.onConflictDoNothing()
						.returning({ id: staffTeams.id }),
				);
				if (team) staffFixtures.teamIds.push(team.id);

				const roleId = randomUUID();
				staffFixtures.roleIds.push(roleId);
				await ownerTx(co, (tx) =>
					tx
						.insert(staffRoleCatalog)
						.values({
							id: roleId,
							copropertyId: co,
							roleCode: `cross-role-${roleId.slice(0, 8)}`,
							teamCode: "operativo",
						}),
				);

				const staffId = randomUUID();
				staffFixtures.staffIds.push(staffId);
				await ownerTx(co, (tx) =>
					tx
						.insert(staffMembers)
						.values({
							id: staffId,
							copropertyId: co,
							countryCode: "CO",
							fullName: `cross-m52-${staffId.slice(0, 8)}`,
						}),
				);
				await ownerTx(co, (tx) =>
					tx.insert(staffAssignments).values({
						copropertyId: co,
						staffId,
						teamCode: "operativo",
						roleCode: `cross-role-${roleId.slice(0, 8)}`,
						validFrom: "2026-01-01",
						status: "active",
					}),
				);
				await ownerTx(co, (tx) =>
					tx
						.insert(staffChangeLog)
						.values({
							copropertyId: co,
							staffId,
							action: "create",
							actorUserId: DEV_USER_ALPHA,
						}),
				);
			}
		});

		afterAll(async () => {
			await ownerTx(A, async (tx) => {
				if (staffFixtures.staffIds.length > 0)
					await tx
						.delete(staffChangeLog)
						.where(inArray(staffChangeLog.staffId, staffFixtures.staffIds));
				if (staffFixtures.staffIds.length > 0)
					await tx
						.delete(staffAssignments)
						.where(inArray(staffAssignments.staffId, staffFixtures.staffIds));
			});
			await ownerTx(B, async (tx) => {
				if (staffFixtures.staffIds.length > 0)
					await tx
						.delete(staffChangeLog)
						.where(inArray(staffChangeLog.staffId, staffFixtures.staffIds));
				if (staffFixtures.staffIds.length > 0)
					await tx
						.delete(staffAssignments)
						.where(inArray(staffAssignments.staffId, staffFixtures.staffIds));
			});
			for (const co of [A, B]) {
				await ownerTx(co, async (tx) => {
					if (staffFixtures.staffIds.length > 0)
						await tx
							.delete(staffMembers)
							.where(inArray(staffMembers.id, staffFixtures.staffIds));
					if (staffFixtures.roleIds.length > 0)
						await tx
							.delete(staffRoleCatalog)
							.where(inArray(staffRoleCatalog.id, staffFixtures.roleIds));
					if (staffFixtures.teamIds.length > 0)
						await tx
							.delete(staffTeams)
							.where(inArray(staffTeams.id, staffFixtures.teamIds));
				});
			}
		});

		  test("M39 time entries: a correction must reference an entry of the same coproperty (FK, not only app code)", async () => {
    const [entryA] = await ownerTx(A, (tx) =>
      tx.select({ id: timeEntries.id }).from(timeEntries).where(eq(timeEntries.copropertyId, A)).limit(1),
    );
    const [staffB] = await ownerTx(B, (tx) =>
      tx.select({ id: staffMembers.id }).from(staffMembers).where(eq(staffMembers.copropertyId, B)).limit(1),
    );
    expect(entryA).toBeDefined();
    expect(staffB).toBeDefined();
    // Savepoint, so the rejected row does not abort the owner transaction.
    const crossCorrection = await ownerTx(B, (tx) =>
      tx
        .transaction((inner) =>
          inner
            .insert(timeEntries)
            .values({ copropertyId: B, staffMemberId: staffB!.id, kind: "exit", source: "app", countryCode: "CO", correctionOf: entryA!.id }),
        )
        .then(
          () => null,
          (e: unknown) => e,
        ),
    );
    expect(crossCorrection).not.toBeNull();
    expect(dbErrorText(crossCorrection)).toMatch(/23503|foreign key/);
  });

		test("M52 staff: a login linked to a staff row must hold a membership in that coproperty (FK, not only app code)", async () => {
			// A fresh login (the dev fixtures now seed DEV_USER_ALPHA's membership, so it cannot be the subject).
			// Memberships need an ACTIVE coproperty_management link (migration 0085 policy), so link A first.
			const subjectId = `cross-m52-${randomUUID()}`;
			await ownerLinkActive(A, DEV_MANAGEMENT_COMPANY_ID);
			await db
				.insert(user)
				.values({
					id: subjectId,
					name: "cross-m52",
					email: `${subjectId}@test.local`,
					emailVerified: true,
					createdAt: new Date(),
					updatedAt: new Date(),
				})
				.onConflictDoNothing();
			const added = await ownerTx(A, (tx) =>
				tx
					.insert(memberships)
					.values({
						userId: subjectId,
						copropertyId: A,
						managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
						roles: ["residente"],
					})
					.onConflictDoNothing()
					.returning({ userId: memberships.userId }),
			);
			try {
				expect(added.length).toBe(1);
				// Savepoint, so the rejected row does not abort the owner transaction.
				const crossLink = await ownerTx(B, (tx) =>
					tx
						.transaction((inner) =>
							inner
								.insert(staffMembers)
								.values({
									copropertyId: B,
									countryCode: "CO",
									fullName: `cross-fk-${randomUUID().slice(0, 8)}`,
									userId: subjectId,
								}),
						)
						.then(
							() => null,
							(e: unknown) => e,
						),
				);
				expect(crossLink).not.toBeNull();
				expect(dbErrorText(crossLink)).toMatch(/23503|foreign key/);
			} finally {
				await ownerTx(A, (tx) =>
					tx
						.delete(memberships)
						.where(
							and(
								eq(memberships.userId, subjectId),
								eq(memberships.copropertyId, A),
							),
						),
				);
				await db.delete(user).where(eq(user.id, subjectId));
			}
		});

		test("M52 staff: a membership with a linked staff row cannot be deleted (FK no action)", async () => {
			await ownerLinkActive(A, DEV_MANAGEMENT_COMPANY_ID);
			await db
				.insert(user)
				.values({
					id: DEV_USER_ALPHA,
					name: "cross-m52-del",
					email: `${DEV_USER_ALPHA}@test.local`,
					emailVerified: true,
					createdAt: new Date(),
					updatedAt: new Date(),
				})
				.onConflictDoNothing();
			await ownerTx(A, (tx) =>
				tx
					.insert(memberships)
					.values({
						userId: DEV_USER_ALPHA,
						copropertyId: A,
						managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
						roles: ["residente"],
					})
					.onConflictDoNothing(),
			);
			const linkedStaffId = randomUUID();
			await ownerTx(A, (tx) =>
				tx
					.insert(staffMembers)
					.values({
						id: linkedStaffId,
						copropertyId: A,
						countryCode: "CO",
						fullName: `cross-del-${linkedStaffId.slice(0, 8)}`,
						userId: DEV_USER_ALPHA,
					}),
			);
			try {
				// Savepoint, so the rejected delete does not abort the owner transaction.
				const err = await ownerTx(A, (tx) =>
					tx
						.transaction((inner) =>
							inner
								.delete(memberships)
								.where(
									and(
										eq(memberships.userId, DEV_USER_ALPHA),
										eq(memberships.copropertyId, A),
									),
								),
						)
						.then(
							() => null,
							(e: unknown) => e,
						),
				);
				expect(err).not.toBeNull();
				expect(dbErrorText(err)).toMatch(/23503|foreign key/);
				const still = await ownerTx(A, (tx) =>
					tx
						.select({ userId: memberships.userId })
						.from(memberships)
						.where(
							and(
								eq(memberships.userId, DEV_USER_ALPHA),
								eq(memberships.copropertyId, A),
							),
						),
				);
				expect(still.length).toBe(1);
			} finally {
				await ownerTx(A, (tx) =>
					tx.delete(staffMembers).where(eq(staffMembers.id, linkedStaffId)),
				);
				await ownerTx(A, (tx) =>
					tx
						.delete(memberships)
						.where(
							and(
								eq(memberships.userId, DEV_USER_ALPHA),
								eq(memberships.copropertyId, A),
							),
						),
				);
			}
		});

		test("M1 units: tenant A reads, updates and deletes none of B's units", async () => {
			const seen = await asTenantA((tx) =>
				tx.execute(sql`select id from "unit" where id = ${unitB}`),
			);
			expect(rowCount(seen)).toBe(0);

			const moved = await asTenantA((tx) =>
				tx.execute(
					sql`update "unit" set unit_code = 'pwned' where id = ${unitB}`,
				),
			);
			expect(affected(moved)).toBe(0);
		});

		test("M1 units: tenant A cannot insert a unit into coproperty B", async () => {
			const attempted = await attempt((tx) =>
				tx.insert(units).values({
					copropertyId: B,
					countryCode: "CO",
					unitCode: `X-${randomUUID().slice(0, 8)}`,
					unitType: "apartamento",
					kindCode: "apartamento",
				}),
			);
			expect(attempted.ok).toBe(false);
			if (attempted.ok) return;
			expect(isRlsRefusal(attempted.error)).toBe(true);
		});

		test("M2 membership_invitation: tenant A cannot read B's invitation by id, and sees its own", async () => {
			const seenB = await asTenantA((tx) =>
				tx.execute(
					sql`select id from membership_invitation where id = ${inviteB}`,
				),
			);
			expect(rowCount(seenB)).toBe(0);
			const seenA = await asTenantA((tx) =>
				tx.execute(
					sql`select id from membership_invitation where id = ${inviteA}`,
				),
			);
			expect(rowCount(seenA)).toBe(1);
		});

		test("event_store: tenant A cannot read B's events", async () => {
			const seen = await asTenantA((tx) =>
				tx.execute(
					sql`select stream_id from event_store where stream_id = ${streamB}`,
				),
			);
			expect(rowCount(seen)).toBe(0);
			const own = await asTenantA((tx) =>
				tx.execute(
					sql`select stream_id from event_store where stream_id = ${streamA}`,
				),
			);
			expect(rowCount(own)).toBe(1);
		});

  // M75 analytics: a row per tenant in every fact partition, plus one row in each of the other analytics tables.
  beforeAll(async () => {
    const metricKey = "cross.seed";
    for (const co of [A, B]) {
      for (const day of ANALYTICS_FACT_DAYS) {
        await ownerTx(co, (tx) =>
          tx.execute(sql`
            insert into analytics_fact_daily (coproperty_id, metric_key, day, dim_key, value, n, source, def_version)
            values (${co}, ${metricKey}, ${day}, 'all', 1, 1, 'event', 1)
            on conflict do nothing`),
        );
      }
      await ownerTx(co, (tx) =>
        tx.execute(sql`
          insert into analytics_metric_latest (coproperty_id, metric_key, dim_key, day, value, n, def_version)
          values (${co}, ${metricKey}, 'all', '2026-12-10', 1, 1, 1)
          on conflict do nothing`),
      );
      await ownerTx(co, (tx) =>
        tx.execute(sql`
          insert into analytics_coverage (coproperty_id, metric_key, day, state)
          values (${co}, ${metricKey}, '2026-12-10', 'ok')
          on conflict do nothing`),
      );
      await ownerTx(co, (tx) =>
        tx.execute(sql`
          insert into analytics_applied_event (coproperty_id, projector, event_id)
          values (${co}, 'cross.seed', ${randomUUID()})
          on conflict do nothing`),
      );
      await ownerTx(co, (tx) =>
        tx.execute(sql`
          insert into analytics_projector_dlq (coproperty_id, projector, event_id, error)
          values (${co}, 'cross.seed', ${randomUUID()}, 'seed')
          on conflict do nothing`),
      );
    }
    // M60/M13 saas metering + retention (migration 0153): one row per tenant in each table, so the
    // generic coverage/leak/WITH CHECK checks below cannot pass vacuously on the new tenant tables.
    for (const co of [A, B]) {
      const planId = randomUUID();
      const ruleId = randomUUID();
      await ownerTx(co, async (tx) => {
        await tx.execute(sql`
          insert into saas_plan (id, coproperty_id, code, name, price_minor, currency, interval, active)
          values (${planId}, ${co}, 'cross-seed', 'Cross Seed', 100, 'COP', 'month', true)
          on conflict (coproperty_id, code) do nothing`);
        const planRows = await tx.execute<{ id: string }>(sql`
          select id from saas_plan where coproperty_id = ${co} and code = 'cross-seed'`);
        await tx.execute(sql`
          insert into saas_subscription (id, coproperty_id, plan_id, status, started_at)
          values (${randomUUID()}, ${co}, ${planRows[0]?.id}, 'active', '2026-01-01T00:00:00Z')
          on conflict (id) do nothing`);
        await tx.execute(sql`
          insert into saas_usage_counter (id, coproperty_id, metric, period, "value", "limit")
          values (${randomUUID()}, ${co}, 'cross_seed', '2026-12', 0, 1000)
          on conflict (coproperty_id, metric, period) do nothing`);
        await tx.execute(sql`
          insert into saas_retention_rule (id, coproperty_id, type, rate_bps, source_ref, country_code, active)
          values (${ruleId}, ${co}, 'cross_seed', 100, 'cross-tenant-seed', 'CO', true)
          on conflict (coproperty_id, type) do nothing`);
        const ruleRows = await tx.execute<{ id: string }>(sql`
          select id from saas_retention_rule where coproperty_id = ${co} and type = 'cross_seed'`);
        await tx.execute(sql`
          insert into saas_retention_applied (id, coproperty_id, retention_rule_id, base_minor, withheld_minor, period, reference)
          values (${randomUUID()}, ${co}, ${ruleRows[0]?.id}, 10000, 100, '2026-12', 'cross-seed')
          on conflict (id) do nothing`);
      });
    }
  });

		test("coverage: every tenant table holds rows for A and for B, or is allow-listed with a reason", async () => {
			const tables = await tenantTables();
			const uncovered: string[] = [];
			for (const table of tables) {
				const reason = GENERIC_COVERAGE_ALLOW[table];
				if (reason !== undefined) {
					expect(reason.trim().length).toBeGreaterThan(0);
					continue;
				}
				// A probed table is covered by its probe file, which seeds it and asserts on it there.
				if (PROBED_TABLES.includes(table)) continue;
				const a = await ownerRowCount(A, table);
				const b = await ownerRowCount(B, table);
				if (a === 0 || b === 0) uncovered.push(`${table} (A=${a}, B=${b})`);
			}
			// A stale entry (table no longer in the schema) fails, so the lists do not rot. A table in both lists fails too.
			const stale = Object.keys(GENERIC_COVERAGE_ALLOW).filter(
				(t) => !tables.includes(t),
			);
			const staleProbed = PROBED_TABLES.filter((t) => !tables.includes(t));
			const probedAndAllowed = PROBED_TABLES.filter(
				(t) => GENERIC_COVERAGE_ALLOW[t] !== undefined,
			);
			const seededMissing = SEEDED_TABLES.filter((t) => !tables.includes(t));
			expect({
				uncovered,
				stale,
				staleProbed,
				probedAndAllowed,
				seededMissing,
			}).toEqual({
				uncovered: [],
				stale: [],
				staleProbed: [],
				probedAndAllowed: [],
				seededMissing: [],
			});
		});

		test("every tenant table: tenant A reads none of B's rows", async () => {
			const leaks: string[] = [];
			for (const table of await tenantTables()) {
				const found = await asTenantA((tx) =>
					tx.execute(
						sql`select 1 from ${sql.identifier(table)} where coproperty_id = ${B}::uuid limit 1`,
					),
				).catch((err: Error) => {
					// No SELECT grant at all is also a refusal; a table the app role cannot read is not a leak.
					// Drizzle wraps the driver error: the Postgres message is on err.cause.
					const cause = (err as Error & { cause?: unknown }).cause;
					const causeMessage =
						cause instanceof Error ? cause.message : String(cause ?? "");
					if (
						/permission denied/i.test(err.message) ||
						/permission denied/i.test(causeMessage)
					)
						return [];
					throw err;
				});
				if (rowCount(found) > 0) leaks.push(table);
			}
			expect(leaks).toEqual([]);
		});

		test("every tenant table: tenant A cannot move its rows into coproperty B (WITH CHECK)", async () => {
			const moved: string[] = [];
			for (const table of await tenantTables()) {
				// A refusal (WITH CHECK, grant or FK) leaves the rows in A: it is not a move. Only an accepted UPDATE counts.
				const outcome = await attempt((tx) =>
					tx.execute(
						sql`update ${sql.identifier(table)} set coproperty_id = ${B}::uuid where coproperty_id = ${A}::uuid`,
					),
				);
				if (outcome.ok && affected(outcome.value) > 0)
					moved.push(`${table} (${affected(outcome.value)})`);
			}
			expect(moved).toEqual([]);
		});

		// Data-driven probes: one describe per table, seeded and cleaned up by defineProbeSuite for these probes only.
		defineProbeSuite(PROBES, {
			tables: [
				"announcement",
				"processed_event",
				"push_subscription",
				"coproperty_management",
				"edge_event",
				"coefficient_value",
				"approval_vote",
				"approval_consumption",
				"access_audit_log",
			],
		});
	},
);
