import { eq } from "drizzle-orm";
import { coproperties } from "../db/schema.ts";
import { CopropertyNotFoundError } from "../modules/directorio/service.ts";
import type { DbTx } from "./rls.ts";

/**
 * Serializes work on one coproperty with a row lock on its own coproperties row (#286). It replaces the advisory
 * locks, whose keys pg_locks shows to every role. RLS (coproperties_tenant_isolation) hides the rows of other
 * coproperties, so this lock cannot block another tenant. A row that is not visible throws: a missing scope must fail
 * rather than turn the lock into a no-op.
 *
 * "exclusive" (default) takes FOR NO KEY UPDATE: writers serialize, and it does not conflict with the FOR KEY SHARE
 * that child-table inserts take. "shared" takes FOR SHARE: holders run together, and only exclusive lockers wait.
 */
export async function lockCoproperty(
	tx: DbTx,
	copropertyId: string,
	mode: "exclusive" | "shared" = "exclusive",
): Promise<void> {
	const [row] = await tx
		.select({ id: coproperties.id })
		.from(coproperties)
		.where(eq(coproperties.id, copropertyId))
		.for(mode === "shared" ? "share" : "no key update");
	if (!row) throw new CopropertyNotFoundError();
}
