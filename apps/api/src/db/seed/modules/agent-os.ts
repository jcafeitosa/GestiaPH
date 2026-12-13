// Agent OS demo mandate and one completed run (M42) for each demo coproperty. Data in español (Colombia).
// Idempotent: fixed ids make a second run change nothing. The demo mandate is read/draft only with a zero value
// limit, so no demo agent can move money or write records; issuing a token stays an administrator act in the app
// (no token is seeded). Runs after tenants; the run references the mandate of the same coproperty.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { agentMandates, aiRuns } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const mandateId = (co: number) => stableUuid("aa000042", co * 100 + 1);
const agentId = (co: number) => stableUuid("bb000042", co * 100 + 1);
const runId = (co: number) => stableUuid("cc000042", co * 100 + 1);

export async function seedAgentOs(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(agentMandates)
				.values({
					id: mandateId(c),
					copropertyId,
					agentId: agentId(c),
					modules: ["pqrs", "cartera"],
					tools: ["ledger.read", "pqrs.draft_reply"],
					valueLimitMinor: 0,
					approvedTextRef: "acta-demo-2026-12#m42",
					status: "active",
				})
				.onConflictDoNothing(),
		);
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(aiRuns)
				.values({
					id: runId(c),
					copropertyId,
					mandateId: mandateId(c),
					agentId: agentId(c),
					moduleCode: "pqrs",
					status: "completed",
					costMicroUsd: 0,
					idempotencyKey: `seed-m42-run-${c}`,
					purposeCode: "demo_resumen_pqrs",
					startedAt: new Date("2026-12-10T14:00:00.000Z"),
					endedAt: new Date("2026-12-10T14:01:00.000Z"),
				})
				.onConflictDoNothing(),
		);
	}
}
