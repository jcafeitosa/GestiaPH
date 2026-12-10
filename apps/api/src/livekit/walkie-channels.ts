// GET /v1/calls/walkie/channels (M65 slice 10). Lists the caller's coproperty channels and seeds the defaults once.
import { eq } from "drizzle-orm";
import { walkieChannels } from "../db/schema.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { DEFAULT_WALKIE_CHANNELS } from "./walkie.ts";
import { grantFor } from "./rooms.ts";

/** Inserts the default channels that the coproperty does not have yet. Runs under the tenant scope (RLS WITH CHECK). */
export async function ensureDefaultWalkieChannels(tx: DbTx, copropertyId: string): Promise<void> {
  await tx
    .insert(walkieChannels)
    .values(DEFAULT_WALKIE_CHANNELS.map((c) => ({ copropertyId, slug: c.slug, displayName: c.displayName })))
    .onConflictDoNothing();
}

export async function handleListWalkieChannels(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!grantFor("walkie", ctxOrErr.roles)) return Response.json({ error: "forbiddenRole" }, { status: 403 });

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      await ensureDefaultWalkieChannels(tx, ctxOrErr.copropertyId);
      const rows = await tx
        .select({ id: walkieChannels.id, slug: walkieChannels.slug, displayName: walkieChannels.displayName })
        .from(walkieChannels)
        .where(eq(walkieChannels.copropertyId, ctxOrErr.copropertyId));
      return Response.json({ channels: rows.sort((a, b) => a.slug.localeCompare(b.slug)) });
    },
  );
}
