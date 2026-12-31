import { eq } from "drizzle-orm";
import { coproperties } from "../db/schema.ts";
import { CopropertyNotFoundError } from "../modules/directorio/service.ts";
import type { DbTx } from "./rls.ts";

const STRENGTH = {
	exclusive: "no key update",
	shared: "share",
	no_inserts: "update",
	writer: "key share",
} as const;

/**
 * Serializes work on one coproperty with a row lock on its own coproperties row (#286). It replaces the advisory
 * locks, whose keys pg_locks shows to every role. RLS (coproperties_tenant_isolation) hides the rows of other
 * coproperties, so this lock cannot block another tenant. A row that is not visible throws: a missing scope must fail
 * rather than turn the lock into a no-op.
 *
 * "exclusive" (default) takes FOR NO KEY UPDATE: writers serialize, and it does not conflict with the FOR KEY SHARE
 * that child-table inserts take. "shared" takes FOR SHARE: holders run together, and only exclusive lockers wait.
 *
 * "no_inserts" takes FOR UPDATE: it waits for, and then holds back, every insert of a row that references this
 * coproperty (the FK check takes FOR KEY SHARE). Take it first in the transaction. "writer" takes that same FOR KEY SHARE
 * explicitly, for a writer that reads before its first insert and must not overlap a "no_inserts" holder.
 */
export async function lockCoproperty(
	tx: DbTx,
	copropertyId: string,
	mode: keyof typeof STRENGTH = "exclusive",
): Promise<void> {
	const [row] = await tx
		.select({ id: coproperties.id })
		.from(coproperties)
		.where(eq(coproperties.id, copropertyId))
		.for(STRENGTH[mode]);
	if (!row) throw new CopropertyNotFoundError();
}
