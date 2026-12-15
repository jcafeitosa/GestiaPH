// Walkie channel membership (M65 slice 10, DECIDIDO-CEO 2026-12-11 revogável). admin_ph adds and removes members.
// A staff user gets a walkie token only when a membership row exists (see decideWalkieAdmission); admin_ph always may.
import { and, eq } from "drizzle-orm";
import { walkieChannelMembers, walkieChannels } from "../db/schema.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { isUuidV4 } from "../tenant/auth-dev.ts";
import { withTenantContext, type DbTx } from "../tenant/rls.ts";
import { canManageChannels } from "./walkie-channel-rules.ts";

const FORBIDDEN = { error: "forbidden_role", message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." };
const CHANNEL_NOT_FOUND = { error: "channel_not_found", message: "El canal no existe en esta copropiedad." };
const MAX_USER_ID_LENGTH = 128;

/** True when the user is a member of the channel. RLS limits the row to the caller's coproperty. */
export async function isWalkieChannelMember(tx: DbTx, channelId: string, userId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: walkieChannelMembers.id })
    .from(walkieChannelMembers)
    .where(and(eq(walkieChannelMembers.channelId, channelId), eq(walkieChannelMembers.userId, userId)))
    .limit(1);
  return row !== undefined;
}

/** POST /v1/calls/walkie/channels/:id/members. 201 when the member is new, 200 when already a member. */
export async function handleAddWalkieMember(request: Request, channelId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canManageChannels(ctxOrErr.roles)) return Response.json(FORBIDDEN, { status: 403 });
  if (!isUuidV4(channelId)) return Response.json(CHANNEL_NOT_FOUND, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body", message: "El cuerpo de la solicitud no es válido." }, { status: 400 });
  }
  const raw = typeof body === "object" && body !== null ? (body as { userId?: unknown }).userId : undefined;
  const userId = typeof raw === "string" ? raw.trim() : "";
  if (userId.length === 0 || userId.length > MAX_USER_ID_LENGTH) {
    return Response.json({ error: "invalid_user_id", message: "El identificador del usuario no es válido." }, { status: 422 });
  }

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      const [channel] = await tx
        .select({ id: walkieChannels.id })
        .from(walkieChannels)
        .where(eq(walkieChannels.id, channelId.toLowerCase()))
        .limit(1);
      if (!channel) return Response.json(CHANNEL_NOT_FOUND, { status: 404 });

      const [inserted] = await tx
        .insert(walkieChannelMembers)
        .values({ copropertyId: ctxOrErr.copropertyId, channelId: channel.id, userId, addedBy: ctxOrErr.userId })
        .onConflictDoNothing()
        .returning({ id: walkieChannelMembers.id });
      return Response.json({ member: { channelId: channel.id, userId } }, { status: inserted ? 201 : 200 });
    },
  );
}

/** DELETE /v1/calls/walkie/channels/:id/members/:userId. Idempotent: 204 whether or not a row was removed. */
export async function handleRemoveWalkieMember(request: Request, channelId: string, rawUserId: string): Promise<Response> {
  const userId = rawUserId.trim();
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canManageChannels(ctxOrErr.roles)) return Response.json(FORBIDDEN, { status: 403 });
  if (!isUuidV4(channelId)) return Response.json(CHANNEL_NOT_FOUND, { status: 404 });

  return withTenantContext(
    { userId: ctxOrErr.userId, copropertyId: ctxOrErr.copropertyId, managementCompanyId: ctxOrErr.managementCompanyId },
    async (tx) => {
      const [channel] = await tx
        .select({ id: walkieChannels.id })
        .from(walkieChannels)
        .where(eq(walkieChannels.id, channelId.toLowerCase()))
        .limit(1);
      if (!channel) return Response.json(CHANNEL_NOT_FOUND, { status: 404 });
      await tx
        .delete(walkieChannelMembers)
        .where(and(eq(walkieChannelMembers.channelId, channel.id), eq(walkieChannelMembers.userId, userId)));
      return new Response(null, { status: 204 });
    },
  );
}
