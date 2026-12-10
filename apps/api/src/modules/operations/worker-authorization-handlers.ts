// M72 HTTP routes: resident requests, administration decisions, revocation, and the portería gate (check, entry,
// exit, exception). Every use case runs in one tenant transaction (withTenantContext). Domain denials are returned as
// values, not thrown, so the denial row written to the access log is committed. Answers carry es-CO messages and
// never the document number, the lookup key or the names of other people.
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { hasAnyRole, Role } from "../../auth/roles.ts";
import { env } from "../../env.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { coproperties } from "../../db/schema.ts";
import { appendEvents, type NewEvent } from "../../events/event-store.ts";
import { withTenantContext, type DbTx } from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { unitsOfUser } from "../directorio/units-of-user.ts";
import { createPostgresWorkerAuthorizationRepository } from "./worker-authorization-postgres.ts";
import { createWorkerKeyring, type WorkerKeyring } from "./worker-authorization-keys.ts";
import {
  DENIAL_MESSAGE_ES_CO,
  messageFor,
  parseAuthorizationRequest,
  parseDocumentBody,
  parseGateBody,
  parseRevokeBody,
  DOCUMENT_BODY_FIELDS,
  type FieldError,
} from "./worker-authorization-requests.ts";
import type { DenialReason } from "./worker-authorization-policy.ts";
import {
  createWorkerAuthorizationService,
  type Actor,
  type AuthorizationView,
  type Result,
  type ServiceError,
  type WorkerAuthorizationService,
} from "./worker-authorization-service.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RESIDENT_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];
const ADMIN_ROLES: readonly string[] = [Role.ADMIN_PH];
const GATE_ROLES: readonly string[] = [Role.PORTERIA];
const READ_ROLES: readonly string[] = [Role.ADMIN_PH, Role.PORTERIA, Role.STAFF, Role.DIRECTOR, ...RESIDENT_ROLES];

/** RN-9: the gate and request bodies accept only these keys. Anything else is refused by name-free 400. */
const AUTHORIZATION_FIELDS = [
  "unit_id",
  "document_type",
  "document_number",
  "first_name",
  "second_name",
  "first_surname",
  "second_surname",
  "service_type",
  "valid_from",
  "valid_to",
  "weekdays",
  "window_start",
  "window_end",
  "notes",
  "supplier_id",
];
const REVOKE_FIELDS = ["reason"];
const ENTRY_FIELDS = ["client_event_id", "authorization_id", "reader"];
const OVERRIDE_FIELDS = [...ENTRY_FIELDS, "reason"];

const INVALID_FIELD_MESSAGE = "Envíe solo los campos permitidos para esta operación.";

const HTTP_STATUS: Partial<Record<ServiceError, number>> = {
  forbidden: 403,
  denied: 403,
  not_found: 404,
  version_conflict: 409,
  already_inside: 409,
  not_inside: 409,
  client_event_conflict: 409,
  duplicate_authorization: 409,
  override_not_needed: 409,
  override_not_allowed: 409,
  invalid_transition: 409,
  invalid_pepper: 503,
};

async function readBody(request: Request): Promise<unknown> {
  return request.json().catch(() => undefined);
}

/** True for a plain object whose keys are all allowed. Non-objects pass: the body parser answers them. */
function fieldsAllowed(body: unknown, allowed: readonly string[]): boolean {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return true;
  return Object.keys(body).every((key) => allowed.includes(key));
}

const invalidField = (): Response =>
  Response.json({ error: "invalid_field", message: INVALID_FIELD_MESSAGE }, { status: 400 });

function validationFailed(errors: readonly FieldError[]): Response {
  return Response.json({ error: "validation_failed", message: errors[0]?.message ?? "Revise los datos.", fields: errors }, { status: 400 });
}

function failure(code: ServiceError, reason?: DenialReason): Response {
  if (code === "denied" && reason !== undefined) {
    return Response.json(
      { error: "denied", reason, message: DENIAL_MESSAGE_ES_CO[reason] },
      { status: HTTP_STATUS.denied },
    );
  }
  return Response.json({ error: code, message: messageFor(code) }, { status: HTTP_STATUS[code] ?? 422 });
}

function fromResult<T>(result: Result<T>, onOk: (value: T) => Response): Response {
  return result.ok ? onOk(result.value) : failure(result.code, result.reason);
}

const view = (a: AuthorizationView) => ({
  id: a.id,
  unit_id: a.unitId,
  worker_id: a.workerId,
  service_type: a.serviceType,
  valid_from: a.validFrom,
  valid_to: a.validTo,
  weekdays: a.weekdays,
  window_start: a.window.startMinute,
  window_end: a.window.endMinute,
  approval_mode: a.approvalMode,
  status: a.status,
  supplier_id: a.supplierId,
});

/** Role gate for the route. Null when the caller may proceed. */
async function guard(request: Request, allowed: readonly string[]): Promise<TenantContext | Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAnyRole(ctx.roles, allowed)) return errorResponse("forbiddenRole");
  return ctx;
}

function keyringOrUnavailable(): WorkerKeyring | Response {
  const keyring = createWorkerKeyring(env.WORKER.WORKER_DOC_MASTER_KEY);
  if (keyring === null) {
    return Response.json({ error: "invalid_pepper", message: messageFor("invalid_pepper") }, { status: 503 });
  }
  return keyring;
}

/**
 * Appends one domain event to the stream of its authorization, in the same transaction as the change (ADR-024).
 * The stream version is read in the transaction; a concurrent writer makes appendEvents fail and roll back.
 */
async function emitWorkerEvent(tx: DbTx, coPropertyId: string, event: NewEvent): Promise<void> {
  const authorizationId = String((event.payload as { authorizationId: unknown }).authorizationId);
  const streamId = `worker_authorization:${authorizationId}`;
  const [country] = await tx
    .select({ countryCode: coproperties.countryCode })
    .from(coproperties)
    .where(eq(coproperties.id, coPropertyId))
    .limit(1);
  const current = await tx.execute<{ v: number }>(
    sql`select coalesce(max(stream_version), 0)::int as v from event_store where coproperty_id = ${coPropertyId}::uuid and stream_id = ${streamId}`,
  );
  await appendEvents(tx, {
    copropertyId: coPropertyId,
    countryCode: country?.countryCode ?? "CO",
    streamId,
    expectedVersion: Number(current[0]?.v ?? 0),
    events: [event],
  });
}

function serviceFor(tx: DbTx, keyring: WorkerKeyring): WorkerAuthorizationService {
  return createWorkerAuthorizationService({
    repo: createPostgresWorkerAuthorizationRepository(tx),
    clock: () => new Date(),
    newId: () => randomUUID(),
    pepperFor: keyring.pepperFor,
    sealDocument: keyring.sealDocument,
    // M24/M43 supplier links are not in this branch. Until they exist, a supplier-linked authorization fails closed.
    supplierLinkActive: async () => false,
    emit: (coId, event) => emitWorkerEvent(tx, coId, event),
    offsetMinutes: -5 * 60,
  });
}

/** Runs one use case in the tenant transaction. Actor's unit links come from the M1 link, never from the body. */
async function useCase<T>(
  ctx: TenantContext,
  keyring: WorkerKeyring,
  fn: (svc: WorkerAuthorizationService, actor: Actor) => Promise<T>,
): Promise<T> {
  const unitLinks = await unitsOfUser(ctx.userId, ctx.copropertyId);
  const actor: Actor = { userId: ctx.userId, roles: ctx.roles, unitLinks };
  return withTenantContext(ctx, (tx) => fn(serviceFor(tx, keyring), actor));
}

/** POST /v1/worker-authorizations (resident of the unit). */
export async function handleRequestWorkerAuthorization(request: Request): Promise<Response> {
  const ctx = await guard(request, RESIDENT_ROLES);
  if (ctx instanceof Response) return ctx;
  const body = await readBody(request);
  if (!fieldsAllowed(body, AUTHORIZATION_FIELDS)) return invalidField();
  const parsed = parseAuthorizationRequest(body);
  if (!parsed.ok) return validationFailed(parsed.errors);
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  try {
    const result = await useCase(ctx, keyring, (svc, actor) =>
      svc.requestAuthorization(ctx.copropertyId, actor, parsed.value),
    );
    return fromResult(result, (a) => Response.json({ authorization: view(a) }, { status: 201 }));
  } catch (err) {
    if (isUniqueViolation(err)) return failure("duplicate_authorization");
    throw err;
  }
}

/** GET /v1/worker-authorizations (residents: their units; administration and gate staff: all). */
export async function handleListWorkerAuthorizations(request: Request): Promise<Response> {
  const ctx = await guard(request, READ_ROLES);
  if (ctx instanceof Response) return ctx;
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  const result = await useCase(ctx, keyring, (svc, actor) => svc.list(ctx.copropertyId, actor));
  return fromResult(result, (list) => Response.json({ authorizations: list.map(view) }));
}

/** POST /v1/worker-authorizations/:id/approve|reject (administration, approval mode "admin"). */
export async function handleDecideWorkerAuthorization(
  request: Request,
  id: string,
  to: "approved" | "rejected",
): Promise<Response> {
  const ctx = await guard(request, ADMIN_ROLES);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return failure("not_found");
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  const result = await useCase(ctx, keyring, (svc, actor) =>
    to === "approved" ? svc.approve(ctx.copropertyId, actor, id) : svc.reject(ctx.copropertyId, actor, id),
  );
  return fromResult(result, (a) => Response.json({ authorization: view(a) }));
}

/** POST /v1/worker-authorizations/:id/revoke (resident of the unit, any time; administration with a reason). */
export async function handleRevokeWorkerAuthorization(request: Request, id: string): Promise<Response> {
  const ctx = await guard(request, [...ADMIN_ROLES, ...RESIDENT_ROLES]);
  if (ctx instanceof Response) return ctx;
  if (!UUID_RE.test(id)) return failure("not_found");
  const body = await readBody(request);
  if (!fieldsAllowed(body, REVOKE_FIELDS)) return invalidField();
  const reason = parseRevokeBody(body, { adminRequired: hasAnyRole(ctx.roles, ADMIN_ROLES) });
  if (!reason.ok) return validationFailed(reason.errors);
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  const result = await useCase(ctx, keyring, (svc, actor) => svc.revoke(ctx.copropertyId, actor, id, reason.value ?? undefined));
  return fromResult(result, (a) => Response.json({ authorization: view(a) }));
}

/**
 * POST /v1/porteria/worker-check. The device sends only the minimal fields of the read document. Records nothing:
 * it answers whether an authorization allows entry now, and which unit(s).
 */
export async function handleWorkerCheck(request: Request): Promise<Response> {
  const ctx = await guard(request, GATE_ROLES);
  if (ctx instanceof Response) return ctx;
  const body = await readBody(request);
  if (!fieldsAllowed(body, DOCUMENT_BODY_FIELDS)) return invalidField();
  const parsed = parseDocumentBody(body);
  if (!parsed.ok) return validationFailed(parsed.errors);
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  const result = await useCase(ctx, keyring, (svc, actor) =>
    svc.check(ctx.copropertyId, actor, { documentType: parsed.value.documentType, documentNumber: parsed.value.documentNumber }),
  );
  if (result.ok) {
    return Response.json({
      allowed: true,
      candidates: result.value.candidates.map((c) => ({ authorization_id: c.authorizationId, unit_id: c.unitId })),
    });
  }
  if (result.code === "denied" && result.reason !== undefined) {
    return Response.json({ allowed: false, reason: result.reason, message: DENIAL_MESSAGE_ES_CO[result.reason] });
  }
  return failure(result.code);
}

type GateKind = "entry" | "exit" | "override";

/** POST /v1/porteria/worker-entries|worker-exits|worker-overrides. Idempotent by client_event_id. */
export async function handleWorkerGate(request: Request, kind: GateKind): Promise<Response> {
  const ctx = await guard(request, GATE_ROLES);
  if (ctx instanceof Response) return ctx;
  const body = await readBody(request);
  const allowed = kind === "override" ? OVERRIDE_FIELDS : ENTRY_FIELDS;
  if (!fieldsAllowed(body, allowed)) return invalidField();
  const parsed = parseGateBody(body, { withReason: kind === "override" });
  if (!parsed.ok) return validationFailed(parsed.errors);
  const keyring = keyringOrUnavailable();
  if (keyring instanceof Response) return keyring;
  try {
    const result = await useCase(ctx, keyring, (svc, actor) => {
      if (kind === "entry") return svc.recordEntry(ctx.copropertyId, actor, parsed.value);
      if (kind === "exit") return svc.recordExit(ctx.copropertyId, actor, parsed.value);
      return svc.recordOverride(ctx.copropertyId, actor, parsed.value);
    });
    return fromResult(result, (outcome) =>
      Response.json(
        { kind: outcome.kind, replayed: outcome.replayed, authorization_id: outcome.authorizationId },
        { status: outcome.replayed ? 200 : 201 },
      ),
    );
  } catch (err) {
    if (isUniqueViolation(err)) return failure("client_event_conflict");
    throw err;
  }
}
