// AI daily token budget (M19) for each demo coproperty. Idempotent: the coproperty primary key makes a second
// run change nothing. A missing row or NULL limit means no AI calls (fail closed), so the demo sets an explicit
// small budget; the fraud-risk purpose stays NULL (no decision-support calls in the demo).

import { ownerTx } from "../../../tenant/owner-write.ts";
import { aiBudget } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

export async function seedAi(): Promise<void> {
	for (const copropertyId of COPROPERTIES) {
		await ownerTx(copropertyId, (tx) =>
			tx
				.insert(aiBudget)
				.values({ copropertyId, dailyTokenLimit: 200_000, fraudRiskDailyTokenLimit: null })
				.onConflictDoNothing(),
		);
	}
}
