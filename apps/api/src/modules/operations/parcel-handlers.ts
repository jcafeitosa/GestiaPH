// M4 parcel handlers: registration at the gate (idempotent on client_event_id), unit lookup scoped by role, and the custody
// routes notify, deliver and return (spec M4 section 6). Role gates run before the parcel is loaded; the flow is in parcel-custody.ts.
import { env } from "../../env.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { unitsOfUser } from "../directorio/service.ts";
import { deliverParcel, notifyParcel, returnParcel, type CustodyResult } from "./parcel-custody.ts";
import {
  canLookupParcelsByUnit,
  canRegisterParcel,
  canRunAction,
  checkClientEventId,
  checkOptionalText,
  checkOptionalUnitId,
  checkRecipientUnit,
  seesAllUnits,
  type DeliveryProof,
} from "./parcel-policy.ts";
import { insertParcel, listParcelsForUnit, type ParcelPending } from "./store.ts";

const UNIT_INVALID = {
  error: "validation_error",
  message: "La unidad destinataria es obligatoria y no puede superar 32 caracteres.",
};

const FIELD_INVALID = {
  error: "validation_error",
  message: "Los datos del paquete no son válidos.",
};

const UNIT_NOT_FOUND = {
  error: "validation_error",
  message: "La unidad indicada no existe en esta copropiedad.",
};

const UNIT_LABEL_MISMATCH = {
  error: "validation_error",
  message: "La unidad destinataria no coincide con la unidad indicada.",
};

const IDEMPOTENCY_CONFLICT = {
  error: "idempotency_key_conflict",
  message: "Este identificador de registro ya existe con otros datos.",
};

function parcelBody(row: ParcelPending) {
  return {
    id: row.id,
    status: row.status,
    recipient_unit: row.recipient_unit,
    unit_id: row.unit_id,
    carrier: row.carrier,
    tracking: row.tracking,
    client_event_id: row.client_event_id,
    received_at: row.received_at,
  };
}

/** POST /v1/parcels: portería registers a parcel received at the gate. Replaying a client_event_id answers 200. */
export async function handleRegisterParcel(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canRegisterParcel(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) return Response.json(FIELD_INVALID, { status: 400 });

  const unit = checkRecipientUnit(body.recipient_unit);
  if (!unit.ok) return Response.json(UNIT_INVALID, { status: 400 });
  const unitId = checkOptionalUnitId(body.unit_id);
  if (!unitId.ok) return Response.json(FIELD_INVALID, { status: 400 });
  const carrier = checkOptionalText(body.carrier);
  if (!carrier.ok) return Response.json(FIELD_INVALID, { status: 400 });
  const tracking = checkOptionalText(body.tracking);
  if (!tracking.ok) return Response.json(FIELD_INVALID, { status: 400 });
  // J1 offline queue: the stable event id may arrive as the Idempotency-Key header when the
  // body omits client_event_id. The header only fills the absent body value.
  const rawEventId =
    body.client_event_id ?? request.headers.get("idempotency-key") ?? undefined;
  const clientEventId = checkClientEventId(rawEventId);
  if (!clientEventId.ok) return Response.json(FIELD_INVALID, { status: 400 });

  const result = await insertParcel(ctxOrErr, {
    recipientUnit: unit.unit,
    unitId: unitId.unitId,
    carrier: carrier.value,
    tracking: tracking.value,
    clientEventId: clientEventId.clientEventId,
  });

  switch (result.kind) {
    case "created":
      return Response.json(parcelBody(result.parcel), { status: 201 });
    case "replayed":
      return Response.json(parcelBody(result.parcel), { status: 200 });
    case "conflict":
      return Response.json(IDEMPOTENCY_CONFLICT, { status: 409 });
    case "unit_not_found":
      return Response.json(UNIT_NOT_FOUND, { status: 400 });
    case "unit_label_mismatch":
      return Response.json(UNIT_LABEL_MISMATCH, { status: 400 });
  }
}

/**
 * GET /v1/parcels/by-unit?unit=...: staff see any unit of the coproperty. Residents and copropietarios see parcels only of
 * the units they are linked to (M1, unitsOfUser); a unit that is not theirs answers 200 with an empty list, so the response
 * does not reveal whether the unit exists.
 */
export async function handleListParcelsByUnit(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canLookupParcelsByUnit(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  const unit = checkRecipientUnit(new URL(request.url).searchParams.get("unit"));
  if (!unit.ok) return Response.json(UNIT_INVALID, { status: 400 });

  if (seesAllUnits(ctxOrErr.roles)) {
    return Response.json({ items: await listParcelsForUnit(ctxOrErr, unit.unit) });
  }
  const ownUnits = await unitsOfUser(ctxOrErr.userId, ctxOrErr.copropertyId);
  return Response.json({ items: await listParcelsForUnit(ctxOrErr, unit.unit, ownUnits) });
}

const CUSTODY_FAILURES: Record<Exclude<CustodyResult["kind"], "ok" | "replayed">, { status: number; body: Record<string, string> }> = {
  not_found: { status: 404, body: { error: "parcel_not_found", message: "El paquete no existe en esta copropiedad." } },
  invalid_transition: {
    status: 409,
    body: { error: "invalid_transition", message: "El paquete no está en un estado que permita esta acción." },
  },
  idempotency_key_conflict: { status: 409, body: IDEMPOTENCY_CONFLICT },
  delivery_proof_required: {
    status: 400,
    body: {
      error: "delivery_proof_required",
      message: "Indica quién recibe el paquete y la prueba de entrega (código OTP o firma).",
    },
  },
  otp_invalid: { status: 400, body: { error: "otp_invalid", message: "El código OTP no coincide." } },
  otp_expired: {
    status: 400,
    body: { error: "otp_expired", message: "El código OTP venció. Usa la firma como prueba de entrega." },
  },
  otp_locked: {
    status: 423,
    body: {
      error: "otp_locked",
      message: "El código OTP quedó bloqueado por demasiados intentos. Usa la firma como prueba de entrega.",
    },
  },
};

const KEY_INVALID = { error: "validation_error", message: "El encabezado Idempotency-Key es obligatorio y debe ser un UUID." };
const BODY_INVALID = { error: "validation_error", message: "Los datos de la acción no son válidos." };
const FORBIDDEN_ACTION = { error: "forbidden_role", message: "Tu rol no puede realizar esta acción sobre el paquete." };

function custodyResponse(result: CustodyResult, okStatus: number): Response {
  if (result.kind === "ok" || result.kind === "replayed") {
    return Response.json(parcelBody(result.parcel), { status: result.kind === "replayed" ? 200 : okStatus });
  }
  const failure = CUSTODY_FAILURES[result.kind];
  return Response.json(failure.body, { status: failure.status });
}

async function readBodyObject(request: Request): Promise<Record<string, unknown> | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return Response.json(BODY_INVALID, { status: 400 });
  return body as Record<string, unknown>;
}

/** Idempotency-Key header for custody moves (spec section 6): required, a UUID. */
function idempotencyKey(request: Request): string | null {
  const checked = checkClientEventId(request.headers.get("idempotency-key") ?? undefined);
  return checked.ok && checked.clientEventId ? checked.clientEventId : null;
}

/** Parcel id from `/v1/parcels/:id/...`, passed by the route. */
function parcelIdOf(raw: string): string {
  return decodeURIComponent(raw);
}

/** POST /v1/parcels/:id/notify: portería or admin_ph. Generates the OTP, notifies the resident once (RN-4). */
export async function handleNotifyParcel(request: Request, rawParcelId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canRunAction("notify", ctxOrErr.roles)) return Response.json(FORBIDDEN_ACTION, { status: 403 });

  // J1 offline: notify is idempotent by construction (a repeat notify answers the stored parcel
  // and sends nothing). An Idempotency-Key header is accepted for the offline retry contract
  // and validated when present; a malformed key is refused before any write.
  const notifyKey = request.headers.get("idempotency-key");
  if (notifyKey !== null) {
    const checked = checkClientEventId(notifyKey);
    if (!checked.ok || !checked.clientEventId) {
      return Response.json(
        { error: "validation_error", message: "El encabezado Idempotency-Key no es un UUID válido." },
        { status: 400 },
      );
    }
  }

  const result = await notifyParcel(ctxOrErr, parcelIdOf(rawParcelId), env.PARCEL_OTP_PEPPER, new Date());
  return custodyResponse(result, 200);
}

/**
 * PATCH /v1/parcels/:id/deliver: portería only. Body: delivered_to_person and proof { method: "otp", otp_code } or
 * { method: "signature", signature_ref }. Idempotency-Key required (RN-12, D-11).
 */
export async function handleDeliverParcel(request: Request, rawParcelId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canRunAction("deliver", ctxOrErr.roles)) return Response.json(FORBIDDEN_ACTION, { status: 403 });

  const clientEventId = idempotencyKey(request);
  if (!clientEventId) return Response.json(KEY_INVALID, { status: 400 });

  const body = await readBodyObject(request);
  if (body instanceof Response) return body;

  const name = typeof body.delivered_to_person === "string" ? body.delivered_to_person.trim() : "";
  if (name.length > 120) return Response.json(BODY_INVALID, { status: 400 });

  const rawProof = typeof body.proof === "object" && body.proof !== null ? (body.proof as Record<string, unknown>) : undefined;
  let proof: DeliveryProof | undefined;
  if (rawProof?.method === "otp") {
    const code = typeof rawProof.otp_code === "string" ? rawProof.otp_code.trim() : "";
    if (!/^[0-9]{6}$/.test(code)) return Response.json(BODY_INVALID, { status: 400 });
    proof = { method: "otp", otpCode: code };
  } else if (rawProof?.method === "signature") {
    const ref = typeof rawProof.signature_ref === "string" ? rawProof.signature_ref.trim() : "";
    if (ref.length === 0 || ref.length > 200) {
      return Response.json(CUSTODY_FAILURES.delivery_proof_required.body, { status: 400 });
    }
    proof = { method: "signature", signatureRef: ref };
  }
  if (!proof || name.length === 0) {
    return Response.json(CUSTODY_FAILURES.delivery_proof_required.body, { status: 400 });
  }

  const result = await deliverParcel(
    ctxOrErr,
    parcelIdOf(rawParcelId),
    { deliveredToPerson: name, proof, clientEventId },
    env.PARCEL_OTP_PEPPER,
    new Date(),
  );
  return custodyResponse(result, 200);
}

const RETURN_REASONS = ["plazo_vencido", "rechazo", "otro"] as const;

/** PATCH /v1/parcels/:id/return: admin_ph only. Body: reason. Idempotency-Key required. */
export async function handleReturnParcel(request: Request, rawParcelId: string): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!canRunAction("return", ctxOrErr.roles)) return Response.json(FORBIDDEN_ACTION, { status: 403 });

  const clientEventId = idempotencyKey(request);
  if (!clientEventId) return Response.json(KEY_INVALID, { status: 400 });

  const body = await readBodyObject(request);
  if (body instanceof Response) return body;
  const reason = RETURN_REASONS.find((r) => r === body.reason);
  if (!reason) return Response.json(BODY_INVALID, { status: 400 });

  const result = await returnParcel(ctxOrErr, parcelIdOf(rawParcelId), { reason, clientEventId }, new Date());
  return custodyResponse(result, 200);
}
