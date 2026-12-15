// GET /v1/calls/walkie/channels (M65 slice 10). Lists the caller's coproperty channels and seeds the defaults once.
import { eq } from "drizzle-orm";
import { walkieChannels } from "../db/schema.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { DEFAULT_WALKIE_CHANNELS } from "./walkie.ts";
import { grantFor } from "./rooms.ts";
import { canManageChannels, validateChannelInput } from "./walkie-channel-rules.ts";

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
  if (!grantFor("walkie", ctxOrErr.roles)) {
    return Response.json(
      { error: "forbidden_role", message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." },
      { status: 403 },
    );
  }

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

/** POST /v1/calls/walkie/channels (M65 slice 10). Admin adds a channel. A slug already in use gives 409. */
export async function handleCreateWalkieChannel(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canManageChannels(ctxOrErr.roles)) return Response.json({ error: "forbidden_role", message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body", message: "El cuerpo de la solicitud no es válido." }, { status: 400 });
  }
  const parsed = validateChannelInput(body);
  if (!parsed.ok) {
    const message =
      parsed.error === "invalid_slug"
        ? "El nombre del canal no es válido. Usa letras minúsculas, números y guiones."
        : parsed.error === "invalid_display_name"
          ? "El nombre visible del canal no es válido."
          : "El cuerpo de la solicitud no es válido.";
    return Response.json({ error: parsed.error, message }, { status: 422 });
  }

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      const [row] = await tx
        .insert(walkieChannels)
        .values({ copropertyId: ctxOrErr.copropertyId, slug: parsed.value.slug, displayName: parsed.value.displayName })
        .onConflictDoNothing()
        .returning({ id: walkieChannels.id, slug: walkieChannels.slug, displayName: walkieChannels.displayName });
      if (!row) return Response.json({ error: "slug_taken", message: "Ya existe un canal con ese nombre en esta copropiedad." }, { status: 409 });
      return Response.json({ channel: row }, { status: 201 });
    },
  );
}
