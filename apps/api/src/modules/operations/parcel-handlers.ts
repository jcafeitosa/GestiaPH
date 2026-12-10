// M4 parcel handlers: registration at the gate (idempotent on client_event_id) and unit lookup scoped by role.
// The custody transitions (notify, deliver, return) have no route yet; the store function transitionParcel is ready for them.
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { unitsOfUser } from "../directorio/units-of-user.ts";
import {
  canLookupParcelsByUnit,
  canRegisterParcel,
  checkClientEventId,
  checkOptionalText,
  checkOptionalUnitId,
  checkRecipientUnit,
  seesAllUnits,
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
  const clientEventId = checkClientEventId(body.client_event_id);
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
