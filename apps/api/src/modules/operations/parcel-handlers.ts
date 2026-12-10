// M4 parcel handlers: gate registration and unit lookup. The custody transitions (notify, deliver, return)
// have no handler yet: the parcel table has no status column (see the M4 report and parcel-policy.ts).
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { canLookupParcelsByUnit, canRegisterParcel, checkRecipientUnit } from "./parcel-policy.ts";
import { insertParcel, listParcelsForUnit } from "./store.ts";

const UNIT_INVALID = {
  error: "validation_error",
  message: "La unidad destinataria es obligatoria y no puede superar 32 caracteres.",
};

/** POST /v1/parcels: portería registers a parcel received at the gate. */
export async function handleRegisterParcel(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canRegisterParcel(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  let body: { recipient_unit?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const unit = checkRecipientUnit(body.recipient_unit);
  if (!unit.ok) return Response.json(UNIT_INVALID, { status: 400 });

  const row = await insertParcel(ctxOrErr, unit.unit);
  return Response.json(
    { id: row.id, status: "received", recipient_unit: row.recipient_unit, received_at: row.received_at },
    { status: 201 },
  );
}

/**
 * GET /v1/parcels/by-unit?unit=...: staff lookup of one unit's parcels. Residents get 403 until the
 * user-to-unit link exists; then the resident view (`/v1/parcels/mine`) can be added.
 */
export async function handleListParcelsByUnit(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;

  if (!canLookupParcelsByUnit(ctxOrErr.roles)) return errorResponse("forbiddenRole");

  const unit = checkRecipientUnit(new URL(request.url).searchParams.get("unit"));
  if (!unit.ok) return Response.json(UNIT_INVALID, { status: 400 });

  return Response.json({ items: await listParcelsForUnit(ctxOrErr, unit.unit) });
}
