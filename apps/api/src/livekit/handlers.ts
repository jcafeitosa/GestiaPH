// POST /v1/calls/token (ADR-028 §4, M65 §2). Slice 1: intercom caller side only.
import { requireTenantContext } from "../tenant/guard.ts";
import { errorResponse } from "../tenant/errors.ts";
import { isUuidV4 } from "../tenant/auth-dev.ts";
import { loadLiveKitConfig } from "./config.ts";
import { buildRoomName, grantFor, isRoomKind, type RoomKind } from "./rooms.ts";
import { mintJoinToken, MAX_TOKEN_TTL_SECONDS } from "./tokens.ts";

/** Kinds that the endpoint may mint in this slice. Other kinds wait for their module rules (M65 §8). */
const ENABLED_KINDS: readonly RoomKind[] = ["intercom"];

export async function handleMintCallToken(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalidBody" }, { status: 400 });
  }
  const { kind, resourceId } = (body ?? {}) as { kind?: unknown; resourceId?: unknown };
  if (!isRoomKind(kind) || !ENABLED_KINDS.includes(kind)) {
    return Response.json({ error: "roomKindNotEnabled" }, { status: 422 });
  }
  if (typeof resourceId !== "string" || !isUuidV4(resourceId)) {
    return Response.json({ error: "invalidResourceId" }, { status: 422 });
  }

  const grant = grantFor(kind, ctxOrErr.roles);
  if (!grant) return errorResponse("forbiddenRole");

  const config = loadLiveKitConfig();
  if (!config) return Response.json({ error: "livekitNotConfigured" }, { status: 503 });

  const room = buildRoomName({ copropertyId: ctxOrErr.copropertyId, kind, resourceId });
  const token = await mintJoinToken(config, { identity: ctxOrErr.userId, room, grant });
  return Response.json({
    url: config.url,
    room,
    token,
    expiresInSeconds: MAX_TOKEN_TTL_SECONDS,
  });
}
