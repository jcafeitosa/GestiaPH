// #543 (M36 RN-9 / M32 RN-2, T-8): the rendición completes only with M36 completed. GET
// /v1/governance/rendicion-status answers 409 signature_not_completed while this coproperty has no
// approved M32 approval flow, and 200 with the rendicion status once that flow is approved.
// Needs TEST_DATABASE_URL (migrations applied, via scripts/test-db.sh).
import { beforeEach, describe, expect, test } from "bun:test";
import { rendicionStatusSchema } from "@gestiaph/contracts/governance";
import { createApp } from "../../app.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_GAMMA,
	resetDevTenantStore,
} from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { castApprovalVote, hasApprovedRendicionApproval } from "./store.ts";
import { resetApprovalFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const app = createApp();

const ctx = (userId: string, copropertyId = DEV_COPROPERTY_A): TenantContext => ({
	userId,
	managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
	copropertyId,
	roles: ["presidente_consejo", "consejero"],
});

function statusReq(copropertyId = DEV_COPROPERTY_A): Request {
	return new Request("http://localhost/v1/governance/rendicion-status", {
		headers: { "x-coproperty-id": copropertyId, "x-dev-user-id": DEV_USER_GAMMA },
	});
}

describe.skipIf(!DB_TESTS)("#543: rendicion gate (HTTP + Postgres)", () => {
	beforeEach(async () => {
		resetDevTenantStore();
		await resetApprovalFixtures();
	});

	test("pending M32 approval: 409 signature_not_completed and the gate reads incomplete", async () => {
		// Seeded appr-002 (M32, BOARD_ALL, 3 of 5 votes) is still pending.
		expect(await hasApprovedRendicionApproval(ctx(DEV_USER_GAMMA))).toBe(false);
		const res = await app.handle(statusReq());
		expect(res.status).toBe(409);
		expect(((await res.json()) as { error: string }).error).toBe("signature_not_completed");
	});

	test("approving the M32 flow completes the rendicion: 200 with the status contract", async () => {
		await castApprovalVote(ctx("10000000-0000-4000-8000-0000000000a1"), "appr-002", "approve");
		const stillPending = await app.handle(statusReq());
		expect(stillPending.status).toBe(409);

		await castApprovalVote(ctx("10000000-0000-4000-8000-0000000000a2"), "appr-002", "approve");
		expect(await hasApprovedRendicionApproval(ctx(DEV_USER_GAMMA))).toBe(true);

		const res = await app.handle(statusReq());
		expect(res.status).toBe(200);
		const body = rendicionStatusSchema.parse(await res.json());
		expect(body).toEqual({
			open_period: null,
			status: "completada",
			prestacion_administradora_required: false,
		});
	});

	test("approval in coproperty A does not complete the rendicion of coproperty B", async () => {
		await castApprovalVote(ctx("10000000-0000-4000-8000-0000000000a1"), "appr-002", "approve");
		await castApprovalVote(ctx("10000000-0000-4000-8000-0000000000a2"), "appr-002", "approve");
		expect(await hasApprovedRendicionApproval(ctx(DEV_USER_GAMMA))).toBe(true);
		expect(await hasApprovedRendicionApproval(ctx(DEV_USER_GAMMA, DEV_COPROPERTY_B))).toBe(false);
	});
});
