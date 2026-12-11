// POST /v1/access/doors/:id/unlock (M12 PR 1). Thin handler: role gate, input validation, then one event appended
// to the stream keyed by Idempotency-Key. A repeated key replays the stored command with 200 and the same body.
// No broker publish here: a later PR wires MQTT (gestiaph/{coproperty_id}/command/...) from the recorded event.
import { randomUUID } from "node:crypto";
import { appendEvents, readStream, StreamVersionConflictError } from "../events/event-store.ts";
import { errorResponse } from "../tenant/errors.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import { withTenantContext } from "../tenant/rls.ts";
import {
  DOOR_COMMAND_REQUESTED,
  DOOR_UNLOCK_ROLE,
  doorCommandStreamId,
  isUuid,
  validateIdempotencyKey,
  validateUnlockInput,
} from "./door-unlock-rules.ts";
import { copropertyCountryCode } from "../tenant/country.ts";

// One error body for every route: { error: "<snake_case_code>", message: "<es-CO text>" } (see tenant/errors.ts).
const UNLOCK_ERROR_MESSAGES: Record<string, string> = {
  door_not_found: "La puerta no existe en este conjunto.",
  invalid_body: "Cuerpo de la solicitud inválido.",
  idempotency_key_required: "Falta el encabezado Idempotency-Key.",
  invalid_idempotency_key: "El encabezado Idempotency-Key no es válido.",
  reason_required: "Indica el motivo de la apertura.",
  invalid_reason: "El motivo de la apertura no es válido.",
  idempotency_key_reused: "Esa clave ya se usó para otra apertura.",
  command_not_replayable: "No fue posible recuperar la apertura registrada.",
};

function unlockError(code: string, status: number): Response {
  return Response.json({ error: code, message: UNLOCK_ERROR_MESSAGES[code] }, { status });
}

type StoredCommand = { command_id: string; door_id: string; reason: string };

function asStoredCommand(payload: unknown): StoredCommand | null {
  if (typeof payload !== "object" || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.command_id !== "string" || typeof p.door_id !== "string" || typeof p.reason !== "string") return null;
  return { command_id: p.command_id, door_id: p.door_id, reason: p.reason };
}

export async function handleUnlockDoor(request: Request, doorId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!ctxOrErr.roles.includes(DOOR_UNLOCK_ROLE)) {
    return errorResponse("forbiddenRole");
  }
  if (!isUuid(doorId)) return unlockError("door_not_found", 404);

  const key = validateIdempotencyKey(request.headers.get("idempotency-key"));
  if (!key.ok) return unlockError(key.error, 400);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return unlockError("invalid_body", 400);
  }
  const parsed = validateUnlockInput(body);
  if (!parsed.ok) return unlockError(parsed.error, 400);

  const scope = {
    userId: ctxOrErr.userId,
    copropertyId: ctxOrErr.copropertyId,
    managementCompanyId: ctxOrErr.managementCompanyId,
  };
  const streamId = doorCommandStreamId(key.value);
  const command: StoredCommand = { command_id: randomUUID(), door_id: doorId, reason: parsed.value.reason };

  try {
    // The savepoint of withTenantContext rolls back on conflict, so the caller's transaction stays usable below.
    await withTenantContext(scope, async (tx) =>
      appendEvents(tx, {
        copropertyId: ctxOrErr.copropertyId,
        countryCode: await copropertyCountryCode(tx, ctxOrErr.copropertyId),
        streamId,
        expectedVersion: 0,
        events: [
          {
            type: DOOR_COMMAND_REQUESTED,
            payload: { command_id: command.command_id, door_id: command.door_id, reason: command.reason, action: "unlock" },
            actorUserId: ctxOrErr.userId,
          },
        ],
      }),
    );
    return Response.json({ command_id: command.command_id, status: "queued" }, { status: 201 });
  } catch (err) {
    if (!(err instanceof StreamVersionConflictError)) throw err;
  }

  // The key was already used: the stream exists. Replay it, but only for the same door and reason.
  const stored = await withTenantContext(scope, (tx) => readStream(tx, ctxOrErr.copropertyId, streamId));
  const first = stored[0];
  const previous = first && first.type === DOOR_COMMAND_REQUESTED ? asStoredCommand(first.payload) : null;
  if (!previous) return unlockError("command_not_replayable", 500);
  if (previous.door_id !== doorId || previous.reason !== parsed.value.reason) {
    return unlockError("idempotency_key_reused", 409);
  }
  return Response.json({ command_id: previous.command_id, status: "queued" }, { status: 200 });
}
