// Single retention policy seed (RF-027 #314, migration 0152): one global row per category for CO.
// Every row is fail-closed (period null, automatic purge off) until the legal opinion sets a period;
// the migration already inserts the same defaults, so this step is idempotent belt-and-braces for
// databases seeded before 0152 existed. No personal data in these rows.
import { DEFAULT_RETENTION_POLICIES } from "../../../compliance/retention.ts";
import { db } from "../../client.ts";
import { retentionPolicy } from "../../schema.ts";

export async function seedRetention(): Promise<void> {
	await db
		.insert(retentionPolicy)
		.values(
			DEFAULT_RETENTION_POLICIES.map((p) => ({
				countryCode: p.countryCode,
				category: p.category,
				legalBasisRef: p.legalBasisRef,
				periodMonths: p.periodMonths,
				triggerKind: p.trigger,
				action: p.action,
				legalHold: p.legalHold,
				purgeEnabled: p.purgeEnabled,
			})),
		)
		.onConflictDoNothing();
}
