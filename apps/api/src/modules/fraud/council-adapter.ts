// M36 council adapter for M53 fraud holds (#545, M36 RN-12 / M53 RN-28, T-11): opens the council vote for a held
// act inside the assessment transaction, notifies every council member through M6 (notification_request +
// one in-app delivery_attempt per member) and reads the vote back when M53 releases the hold.
//
// The vote is BOARD_MAJORITY (D-19) with module_ref M53 and subject (fraud_hold, hold id). The action's proposer
// is the linked member: excluded from the eligible voter denominator here and refused at vote time in
// governance/store.ts (castApprovalVote), but still notified like every other member. Notification reaches the
// whole council shell (presidente, consejeros, tesorero and secretario); only voting roles form the denominator,
// so the non-voting secretario receives ciencia without altering the majority. With no eligible voter the adapter
// opens nothing and the hold stays open (fail-closed), exactly like the unwired default.
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
	approval,
	deliveryAttempt,
	eventStore,
	memberships,
	notificationRequest,
} from "../../db/schema.ts";
import { COUNCIL_SHELL_ROLES } from "../../auth/roles.ts";
import { copropertyCountryCode } from "../../tenant/country.ts";
import type { DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { PERMISSIONS, rolesForPermission } from "../../auth/permission-matrix.ts";
import { findApprovalInTx, insertApprovalFlow } from "../governance/store.ts";
import type {
	CouncilApprovalPort,
	CouncilOpenInput,
	CouncilVoteRecord,
} from "./council-port.ts";

/** Voting roles come from the central permission matrix (RF-170 #442). */
const VOTING_ROLES = rolesForPermission(PERMISSIONS.GOVERNANCE_APPROVALS_VOTE);

/** Council members of the coproperty whose membership holds any of the given roles. */
async function councilMemberIds(
	tx: DbTx,
	copropertyId: string,
	roles: readonly string[],
): Promise<string[]> {
	const rows = await tx
		.select({ userId: memberships.userId, roles: memberships.roles })
		.from(memberships)
		.where(eq(memberships.copropertyId, copropertyId));
	const ids = rows
		.filter((r) => r.roles.some((role) => roles.includes(role)))
		.map((r) => r.userId);
	return [...new Set(ids)];
}

/** The fraud.alert.opened.v1 event id of this hold, read in the same transaction that appended it. */
async function alertEventId(tx: DbTx, copropertyId: string, holdId: string): Promise<string> {
	const [row] = await tx
		.select({ eventId: eventStore.eventId })
		.from(eventStore)
		.where(
			and(
				eq(eventStore.copropertyId, copropertyId),
				eq(eventStore.streamId, `fraud:alert:${holdId}`),
				eq(eventStore.type, "fraud.alert.opened.v1"),
			),
		)
		.orderBy(desc(eventStore.streamVersion))
		.limit(1);
	if (!row) throw new Error("fraud alert event not found for hold");
	return row.eventId;
}

async function openVote(tx: DbTx, input: CouncilOpenInput): Promise<{ approvalId: string } | null> {
	// Idempotent per hold: a second opening for the same hold returns the vote that is already open.
	const [existing] = await tx
		.select({ id: approval.id })
		.from(approval)
		.where(
			and(
				eq(approval.copropertyId, input.copropertyId),
				eq(approval.subjectType, input.subjectType),
				eq(approval.subjectId, input.subjectId),
			),
		)
		.limit(1);
	if (existing) return { approvalId: existing.id };

	// Eligible voters: voting roles only, minus the proposer (linked member). Notification set below is wider.
	const voters = await councilMemberIds(tx, input.copropertyId, VOTING_ROLES);
	const eligible = voters.filter((userId) => userId !== input.actorUserId);
	if (eligible.length === 0) return null;
	const members = await councilMemberIds(tx, input.copropertyId, COUNCIL_SHELL_ROLES);

	const ctx: TenantContext = {
		userId: input.actorUserId,
		copropertyId: input.copropertyId,
		managementCompanyId: input.managementCompanyId,
		roles: [],
		principalKind: "human",
	};
	const approvalId = `appr-${randomUUID()}`;
	await insertApprovalFlow(tx, ctx, {
		id: approvalId,
		title: "Revisión de una retención por riesgo",
		amountMinor: input.amountMinor,
		quorum: "double",
		votesRequired: Math.floor(eligible.length / 2) + 1,
		moduleRef: input.moduleRef,
		mode: input.policy,
		order: "parallel",
		subjectType: input.subjectType,
		subjectId: input.subjectId,
		quorumRule: { eligible_voters: eligible.length, majority: "half_plus_one" },
	});

	// Every council member is notified (M6): one request per alert (dedupe key) and one in-app attempt per member.
	const now = new Date();
	const countryCode = await copropertyCountryCode(tx, input.copropertyId);
	const requestId = randomUUID();
	const inserted = await tx
		.insert(notificationRequest)
		.values({
			id: requestId,
			copropertyId: input.copropertyId,
			countryCode,
			category: "operativa",
			dedupeKey: `fraud.alert.opened.v1:${input.subjectId}`,
			sourceEventId: await alertEventId(tx, input.copropertyId, input.subjectId),
			createdAt: now,
		})
		.onConflictDoNothing({
			target: [notificationRequest.copropertyId, notificationRequest.dedupeKey],
		})
		.returning({ id: notificationRequest.id });
	if (inserted[0]) {
		for (const recipientId of members) {
			await tx.insert(deliveryAttempt).values({
				copropertyId: input.copropertyId,
				countryCode,
				requestId: inserted[0].id,
				recipientId,
				channel: "in-app",
				status: "delivered",
				providerRef: `in-app:${inserted[0].id}:${recipientId}`,
				createdAt: now,
				updatedAt: now,
			});
		}
	}
	return { approvalId };
}

async function readVote(
	tx: DbTx,
	approvalId: string,
	copropertyId: string,
): Promise<CouncilVoteRecord | null> {
	const record = await findApprovalInTx(tx, copropertyId, approvalId);
	if (!record) return null;
	return {
		approvalId: record.id,
		copropertyId: record.copropertyId,
		status: record.status,
		subjectType: record.subject_type ?? "",
		subjectId: record.subject_id ?? "",
	};
}

/** Real M36 adapter: the default council port of the fraud service. */
export const m36CouncilAdapter: CouncilApprovalPort = { openVote, readVote };
