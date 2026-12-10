// M72 request validation: body parsing and es-CO messages, ready to wire to routes once the migration exists.
// Format checks only. Business rules (period, schedule, roles, links) run in the service and are mapped here to
// es-CO text. Errors carry field names and messages, never the submitted document or scan.
import { isPersonName, normalizePersonName } from "@gestiaph/contracts/id-document";
import { checkClientEventId, checkReason } from "./visitor-policy.ts";
import {
  DOCUMENT_TYPES_ALLOWED,
  SERVICE_TYPES_ALLOWED,
  ALL_WEEKDAYS_MASK,
  isDateKey,
  normalizeDocumentNumber,
  weekdayMask,
  type DenialReason,
  type DocumentType,
  type ReaderKind,
} from "./worker-authorization-policy.ts";
import type { AuthorizationInput, GateInput, ServiceError } from "./worker-authorization-service.ts";

export type FieldError = { field: string; message: string };
export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

export const ERROR_MESSAGE_ES_CO: Partial<Record<ServiceError, string>> = {
  invalid_range: "El período de la autorización no es válido. La fecha final debe ser igual o posterior a la inicial.",
  window_in_past: "La autorización ya terminó. Indique fechas vigentes.",
  too_long: "La autorización supera el máximo de días permitido en la copropiedad.",
  invalid_weekdays: "Seleccione al menos un día de la semana.",
  invalid_window: "La franja horaria no es válida. La hora de inicio y la de fin deben ser distintas.",
  invalid_transition: "La autorización ya no puede cambiar de estado.",
  invalid_document: "El número de documento no es válido.",
  forbidden: "No tiene permiso para esta acción.",
  reason_required: "Escriba el motivo.",
  supplier_link_required: "El proveedor no tiene un vínculo activo con la copropiedad.",
  duplicate_authorization: "Ya existe una autorización activa para este trabajador en esta unidad.",
  override_not_needed: "El acceso ya está permitido. No requiere excepción.",
  override_not_allowed: "Esta situación no admite excepción. Consulte con la administración.",
  not_found: "No encontramos la autorización.",
  already_inside: "El trabajador ya tiene una entrada abierta.",
  not_inside: "El trabajador no tiene una entrada abierta.",
  version_conflict: "La autorización cambió mientras la procesaba. Intente de nuevo.",
  client_event_conflict: "Este registro ya existe con otros datos.",
  invalid_client_event_id: "El identificador del registro no es válido.",
  invalid_pepper: "No es posible verificar el documento en este momento. Contacte al soporte.",
};

export const DENIAL_MESSAGE_ES_CO: Record<DenialReason, string> = {
  not_authorized: "El trabajador no tiene una autorización vigente.",
  outside_period: "Fuera del período autorizado.",
  outside_window: "Fuera del día u horario autorizado.",
  revoked: "La autorización fue revocada.",
  expired: "La autorización venció.",
};

export function messageFor(code: string): string {
  return ERROR_MESSAGE_ES_CO[code as ServiceError] ?? "No pudimos completar la operación. Intente de nuevo.";
}

const NAME_MAX = 60;
const NOTES_MAX = 500;
const REASON_MAX = 280;
const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function optionalText(value: unknown, field: string, max: number, errors: FieldError[]): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.trim().length > max) {
    errors.push({ field, message: `Use máximo ${max} caracteres.` });
    return null;
  }
  return value.trim() === "" ? null : value.trim();
}

function requiredText(value: unknown, field: string, max: number, message: string, errors: FieldError[]): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim().length > max) {
    errors.push({ field, message });
    return "";
  }
  return value.trim();
}

function parseWeekdays(value: unknown, errors: FieldError[]): number {
  const message = "Seleccione los días de la semana (0 = domingo ... 6 = sábado).";
  if (!Array.isArray(value) || value.length === 0) {
    errors.push({ field: "weekdays", message });
    return 0;
  }
  const days = [...new Set(value)];
  if (!days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
    errors.push({ field: "weekdays", message });
    return 0;
  }
  const mask = weekdayMask(days as number[]);
  return mask >= 1 && mask <= ALL_WEEKDAYS_MASK ? mask : 0;
}

function parseMinute(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const m = HHMM.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** POST /v1/worker-authorizations body (snake_case on the wire, camelCase after parsing). */
export function parseAuthorizationRequest(body: unknown): Parsed<AuthorizationInput> {
  if (!isRecord(body)) return { ok: false, errors: [{ field: "body", message: "Envíe los datos de la autorización." }] };
  const errors: FieldError[] = [];

  // unit_id is a candidate only: the service checks it against the caller's unit links (never trusted alone).
  const unitId = requiredText(body.unit_id, "unit_id", 64, "Indique la unidad.", errors);

  const documentType = body.document_type;
  if (typeof documentType !== "string" || !(DOCUMENT_TYPES_ALLOWED as readonly string[]).includes(documentType)) {
    errors.push({ field: "document_type", message: "Seleccione el tipo de documento." });
  }
  const documentNumber = normalizeDocumentNumber(body.document_number);
  if (documentNumber === null) {
    errors.push({ field: "document_number", message: "Indique un número de documento válido." });
  }

  const firstName = requiredText(body.first_name, "first_name", NAME_MAX, "Indique el primer nombre.", errors);
  const firstSurname = requiredText(body.first_surname, "first_surname", NAME_MAX, "Indique el primer apellido.", errors);
  const secondName = optionalText(body.second_name, "second_name", NAME_MAX, errors);
  const secondSurname = optionalText(body.second_surname, "second_surname", NAME_MAX, errors);

  const serviceType = body.service_type;
  if (typeof serviceType !== "string" || !(SERVICE_TYPES_ALLOWED as readonly string[]).includes(serviceType)) {
    errors.push({ field: "service_type", message: "Seleccione el tipo de servicio." });
  }

  const validFrom = body.valid_from;
  const validTo = body.valid_to;
  if (!isDateKey(validFrom)) errors.push({ field: "valid_from", message: "Use el formato AAAA-MM-DD para la fecha inicial." });
  if (!isDateKey(validTo)) errors.push({ field: "valid_to", message: "Use el formato AAAA-MM-DD para la fecha final." });

  const weekdays = parseWeekdays(body.weekdays, errors);

  const startMinute = parseMinute(body.window_start);
  const endMinute = parseMinute(body.window_end);
  if (startMinute === null || endMinute === null) {
    errors.push({ field: "window", message: "Use el formato HH:MM para la franja horaria." });
  }

  const notes = optionalText(body.notes, "notes", NOTES_MAX, errors);
  const supplierId = optionalText(body.supplier_id, "supplier_id", 64, errors);

  if (errors.length > 0 || documentNumber === null || !isDateKey(validFrom) || !isDateKey(validTo)) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      unitId,
      documentType: documentType as DocumentType,
      documentNumber,
      firstName,
      secondName,
      firstSurname,
      secondSurname,
      serviceType: serviceType as string,
      validFrom,
      validTo,
      weekdays,
      window: { startMinute: startMinute as number, endMinute: endMinute as number },
      notes,
      supplierId,
    },
  };
}

/** Fields the client sends after parsing the document on the device. Anything else is refused (P1). */
export const DOCUMENT_BODY_FIELDS: readonly string[] = [
  "document_type",
  "document_number",
  "first_name",
  "second_name",
  "first_surname",
  "second_surname",
  "reader",
  "client_event_id",
];

export type DocumentBody = {
  documentType: DocumentType;
  documentNumber: string;
  firstName: string;
  secondName: string | null;
  firstSurname: string;
  secondSurname: string | null;
  reader: ReaderKind;
  clientEventId: string | null;
};

const INVALID_FIELD_MESSAGE = "Envíe solo los campos permitidos para leer el documento.";
// [PROVISORIO, longitud de la cédula de ciudadanía: pendente de validação com o número real]
const CC_NUMBER = /^\d{6,10}$/;

/**
 * POST /v1/porteria/worker-check body. The device parses the scan and sends only these fields. The server never
 * receives the raw scan (P1): any other key, including raw, rh, minutiae, birth_date, blood_type or photo, is refused
 * with `invalid_field`, and the message never lists or echoes keys or values.
 */
export function parseDocumentBody(body: unknown): Parsed<DocumentBody> {
  if (!isRecord(body)) return { ok: false, errors: [{ field: "body", message: "Envíe los datos del documento." }] };
  if (Object.keys(body).some((key) => !DOCUMENT_BODY_FIELDS.includes(key))) {
    return { ok: false, errors: [{ field: "invalid_field", message: INVALID_FIELD_MESSAGE }] };
  }
  const errors: FieldError[] = [];

  const documentType = body.document_type;
  if (typeof documentType !== "string" || !(DOCUMENT_TYPES_ALLOWED as readonly string[]).includes(documentType)) {
    errors.push({ field: "document_type", message: "Seleccione el tipo de documento." });
  }

  const number = normalizeDocumentNumber(body.document_number);
  const numberValid =
    number !== null && (documentType !== "CC" || CC_NUMBER.test(number)) && typeof documentType === "string";
  if (!numberValid) {
    errors.push({ field: "document_number", message: "Indique un número de documento válido." });
  }

  const firstName = documentName(body.first_name, "first_name", "Indique el primer nombre.", errors);
  const firstSurname = documentName(body.first_surname, "first_surname", "Indique el primer apellido.", errors);
  const secondName = optionalDocumentName(body.second_name, "second_name", errors);
  const secondSurname = optionalDocumentName(body.second_surname, "second_surname", errors);

  const reader = body.reader;
  if (typeof reader !== "string" || !(READERS as readonly string[]).includes(reader)) {
    errors.push({ field: "reader", message: "Indique cómo se leyó el documento." });
  } else if (reader !== "manual" && documentType !== "CC") {
    errors.push({ field: "reader", message: "Ese lector solo aplica a la cédula de ciudadanía. Digite el documento." });
  }

  const clientEventId = body.client_event_id;
  if (clientEventId !== undefined && clientEventId !== null) {
    if (typeof clientEventId !== "string" || !checkClientEventId(clientEventId).ok) {
      errors.push({ field: "client_event_id", message: messageFor("invalid_client_event_id") });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      documentType: documentType as DocumentType,
      documentNumber: number as string,
      firstName,
      secondName,
      firstSurname,
      secondSurname,
      reader: reader as ReaderKind,
      clientEventId: typeof clientEventId === "string" ? clientEventId : null,
    },
  };
}

function documentName(value: unknown, field: string, message: string, errors: FieldError[]): string {
  if (typeof value !== "string") {
    errors.push({ field, message });
    return "";
  }
  const name = normalizePersonName(value);
  if (name === "" || name.length > NAME_MAX || !isPersonName(name)) {
    errors.push({ field, message });
    return "";
  }
  return name;
}

function optionalDocumentName(value: unknown, field: string, errors: FieldError[]): string | null {
  if (value === undefined || value === null || value === "") return null;
  return documentName(value, field, "Revise el nombre o apellido: solo letras, espacios, apóstrofes o guiones.", errors) || null;
}

const READERS: readonly ReaderKind[] = ["pdf417_cedula", "mrz_td1", "manual"];

/** Entry, exit and exception bodies. client_event_id is required: the PWA creates it offline. */
export function parseGateBody(body: unknown, options: { withReason: boolean }): Parsed<GateInput & { reason: unknown }> {
  if (!isRecord(body)) return { ok: false, errors: [{ field: "body", message: "Envíe los datos del registro." }] };
  const errors: FieldError[] = [];

  const clientEventId = body.client_event_id;
  if (clientEventId === undefined || clientEventId === null) {
    errors.push({ field: "client_event_id", message: "Falta el identificador del registro." });
  } else if (typeof clientEventId !== "string" || !checkClientEventId(clientEventId).ok) {
    errors.push({ field: "client_event_id", message: messageFor("invalid_client_event_id") });
  }

  const authorizationId = requiredText(body.authorization_id, "authorization_id", 64, "Seleccione la autorización.", errors);

  const reader = body.reader ?? "manual";
  if (typeof reader !== "string" || !(READERS as readonly string[]).includes(reader)) {
    errors.push({ field: "reader", message: "Indique cómo se leyó el documento." });
  }

  let reason: unknown = null;
  if (options.withReason) {
    reason = body.reason;
    const r = checkReason(reason);
    if (!r.ok) errors.push({ field: "reason", message: messageFor(r.code) });
    else if (typeof reason === "string" && reason.trim().length > REASON_MAX) {
      errors.push({ field: "reason", message: `Use máximo ${REASON_MAX} caracteres.` });
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      clientEventId: clientEventId as string,
      authorizationId,
      reader: reader as ReaderKind,
      reason,
    },
  };
}

/** Revocation body. The reason is required from the administration (RN-3) and optional from the resident. */
export function parseRevokeBody(body: unknown, options: { adminRequired: boolean }): Parsed<string | null> {
  const raw = isRecord(body) ? body.reason : undefined;
  if (options.adminRequired) {
    const r = checkReason(raw);
    if (!r.ok) return { ok: false, errors: [{ field: "reason", message: messageFor(r.code) }] };
  }
  if (typeof raw === "string" && raw.trim().length > REASON_MAX) {
    return { ok: false, errors: [{ field: "reason", message: `Use máximo ${REASON_MAX} caracteres.` }] };
  }
  return { ok: true, value: typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null };
}
