// M25 convivencia HTTP routes. Each handler: requireTenantContext, role gate, then the service on the Postgres adapter.
// app.ts wraps every route in runInRequestTx, so a transition (state, descargos, decision, audit event) commits as one.
import { Role } from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { unitsOfUser } from "../directorio/service.ts";
import { COLOMBIA_CALENDAR } from "./colombia-holidays.ts";
import { createPostgresCaseRepository } from "./convivencia-pg-repository.ts";
import { CO_CONVIVENCIA_PACK } from "./convivencia-jurisdiction.ts";
import type {
  Actor,
  CaseOrigin,
  CaseState,
  ConvivenciaRole,
  PolicyError,
  Recommendation,
} from "./convivencia-policy.ts";
import { createConvivenciaService } from "./convivencia-service.ts";

/**
 * Committee roles added by CTO migration 0084 (not yet in roles.ts of this branch). Referenced by name here; the
 * membership CHECK that accepts them lives in 0084.
 */
export const ROLE_MIEMBRO_COMITE_CONVIVENCIA = "miembro_comite_convivencia";
export const ROLE_PRESIDENTE_COMITE_CONVIVENCIA = "presidente_comite_convivencia";

const CONSEJO_ROLES: readonly string[] = [Role.PRESIDENTE_CONSEJO, Role.CONSEJERO];
const RESIDENT_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO];

/** Colombian festivos computed per year (Ley 51 de 1983). [RESOLVIDO-PROVISORIO, revisao juridica pendente] */
const CO_CALENDAR = COLOMBIA_CALENDAR;

/** Pure role mapping: which domain actor an HTTP role set plays for an office. Null when the roles do not allow it. */
export function staffActorRole(
  roles: readonly string[],
  office: "admin" | "comite" | "consejo",
): ConvivenciaRole | null {
  if (office === "admin") return roles.includes(Role.ADMIN_PH) ? "admin_ph" : null;
  if (office === "consejo") return roles.some((r) => CONSEJO_ROLES.includes(r)) ? "consejo" : null;
  if (roles.includes(ROLE_PRESIDENTE_COMITE_CONVIVENCIA)) return "comite_presidente";
  if (roles.includes(ROLE_MIEMBRO_COMITE_CONVIVENCIA)) return "comite_miembro";
  return null;
}

export function isResidentRole(roles: readonly string[]): boolean {
  return roles.some((r) => RESIDENT_ROLES.includes(r));
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MESSAGES: Partial<Record<PolicyError, string>> = {
  not_found: "Caso no encontrado.",
  forbidden: "Tu rol no puede realizar esta acción sobre el caso.",
  invalid_transition: "El caso no está en un estado que permita esta acción.",
  invalid_input: "Los datos enviados no son válidos.",
  due_process_incomplete: "El debido proceso no está completo para registrar la decisión.",
  fine_cap_unknown: "La multa no puede registrarse: el tope legal no está confirmado.",
  fine_over_cap: "El monto de la multa supera el tope permitido.",
  version_conflict: "El caso cambió mientras se procesaba. Recarga y vuelve a intentar.",
  outside_contact_window: "La notificación cae fuera del horario de contacto permitido.",
};

const STATUS: Partial<Record<PolicyError, number>> = {
  not_found: 404,
  forbidden: 403,
  invalid_transition: 409,
  version_conflict: 409,
  due_process_incomplete: 409,
  descargos_window_open: 409,
  descargos_window_closed: 409,
  appeal_window_open: 409,
  appeal_window_closed: 409,
  invalid_input: 400,
};

function policyFailure(r: { code: PolicyError; missing?: readonly string[] }): Response {
  return Response.json(
    {
      error: r.code,
      message: MESSAGES[r.code] ?? "La acción no cumple las reglas del proceso de convivencia.",
      ...(r.missing ? { missing: r.missing } : {}),
    },
    { status: STATUS[r.code] ?? 422 },
  );
}

const notFound = () => policyFailure({ code: "not_found" });

type Body = Record<string, unknown>;

async function readBody(request: Request): Promise<Body | Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return Response.json({ error: "invalid_payload", message: "Cuerpo JSON inválido." }, { status: 400 });
  }
  return body as Body;
}

const invalid = (field: string) =>
  Response.json({ error: "invalid_payload", field, message: "Campo inválido." }, { status: 400 });

const str = (b: Body, k: string): string | null =>
  typeof b[k] === "string" && (b[k] as string).trim().length > 0 ? (b[k] as string) : null;
const isoDate = (b: Body, k: string): Date | null => {
  const s = str(b, k);
  if (!s) return null;
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d : null;
};
const positiveInt = (b: Body, k: string): number | null =>
  typeof b[k] === "number" && Number.isInteger(b[k]) && (b[k] as number) >= 1 ? (b[k] as number) : null;
/** Money in minor units: an integer or a decimal string (JSON has no bigint). */
const minor = (b: Body, k: string): bigint | null | undefined => {
  if (b[k] === undefined) return undefined;
  if (typeof b[k] === "number" && Number.isSafeInteger(b[k]) && (b[k] as number) > 0) return BigInt(b[k] as number);
  if (typeof b[k] === "string" && /^[1-9][0-9]{0,30}$/.test(b[k] as string)) return BigInt(b[k] as string);
  return null;
};

/** Full case view for office roles. Money is serialised as a decimal string. */
function caseView(s: CaseState) {
  return {
    id: s.id,
    status: s.status,
    outcome: s.outcome,
    version: s.version,
    origin: s.origin,
    originRef: s.originRef,
    typeCode: s.typeCode,
    affectedUnitId: s.affectedUnitId,
    openedAt: s.openedAt.toISOString(),
    terms: s.terms,
    notice: s.notice && {
      deliveredAt: s.notice.deliveredAt.toISOString(),
      descargosDeadline: s.notice.descargosDeadline.toISOString(),
    },
    descargos: s.descargos.map((d) => ({
      submittedAt: d.submittedAt.toISOString(),
      text: d.text,
      attachmentRefs: d.attachmentRefs,
    })),
    committee: s.committee && {
      actId: s.committee.actId,
      recordedAt: s.committee.recordedAt.toISOString(),
      recommendation: s.committee.recommendation,
    },
    decision: s.decision && {
      kind: s.decision.kind,
      decidedAt: s.decision.decidedAt.toISOString(),
      appealDeadline: s.decision.appealDeadline?.toISOString() ?? null,
      asambleaActaId: s.decision.asambleaActaId,
      amountMinor: s.decision.amountMinor?.toString() ?? null,
      monthlyDuesMinor: s.decision.monthlyDuesMinor?.toString() ?? null,
    },
    appeal: s.appeal && {
      filedAt: s.appeal.filedAt.toISOString(),
      resolution: s.appeal.resolution,
    },
  };
}

/** The affected party's own view: status and version only, no defence text or committee detail. */
const partyView = (s: CaseState) => ({ id: s.id, status: s.status, version: s.version });

async function withService<T>(
  ctx: TenantContext,
  fn: (svc: ReturnType<typeof createConvivenciaService>) => Promise<T>,
): Promise<T> {
  const svc = createConvivenciaService({
    repo: createPostgresCaseRepository(ctx, CO_CONVIVENCIA_PACK),
    calendar: CO_CALENDAR,
    pack: CO_CONVIVENCIA_PACK,
    clock: () => new Date(),
    newId: () => crypto.randomUUID(),
  });
  return fn(svc);
}

// Gate for the affected party. Needs the case's affected unit, so it reads the case first.
async function affectedActor(
  ctx: TenantContext,
  loadAffectedUnit: () => Promise<string | null>,
): Promise<Actor | Response> {
  if (!isResidentRole(ctx.roles)) return errorResponse("forbiddenRole");
  const affectedUnitId = await loadAffectedUnit();
  if (!affectedUnitId) return notFound();
  const units = await unitsOfUser(ctx.userId, ctx.copropertyId);
  if (!units.includes(affectedUnitId)) return errorResponse("forbiddenRole");
  return { role: "afectado", unitId: affectedUnitId };
}

export async function handleOpenConvivenciaCase(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "admin");
  if (!actorRole) return errorResponse("forbiddenRole");

  const body = await readBody(request);
  if (body instanceof Response) return body;
  const affectedUnitId = str(body, "affected_unit_id");
  if (!affectedUnitId || !UUID_RE.test(affectedUnitId)) return invalid("affected_unit_id");
  const origin = str(body, "origin");
  if (!origin) return invalid("origin");
  const typeCode = str(body, "type_code");
  if (!typeCode) return invalid("type_code");
  const descargosBusinessDays = positiveInt(body, "descargos_business_days");
  if (descargosBusinessDays === null) return invalid("descargos_business_days");
  const appealBusinessDays = positiveInt(body, "appeal_business_days");
  if (appealBusinessDays === null) return invalid("appeal_business_days");

  const originRef = str(body, "origin_ref") ?? undefined;
  const result = await withService(ctx, (svc) =>
    svc.openCase(ctx.copropertyId, { role: actorRole }, {
      affectedUnitId,
      origin: origin as CaseOrigin,
      originRef,
      typeCode,
      terms: { descargosBusinessDays, appealBusinessDays },
    }),
  );
  if (!result.ok) return policyFailure(result);
  return Response.json({ case: caseView(result.value) }, { status: 201 });
}

export async function handleGetConvivenciaCase(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const role =
    staffActorRole(ctx.roles, "admin") ?? staffActorRole(ctx.roles, "comite") ?? staffActorRole(ctx.roles, "consejo");
  if (!role) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const state = await withService(ctx, (svc) => svc.get(ctx.copropertyId, id));
  if (!state) return notFound();
  return Response.json({ case: caseView(state) });
}

export async function handleListConvivenciaEvents(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const role =
    staffActorRole(ctx.roles, "admin") ?? staffActorRole(ctx.roles, "comite") ?? staffActorRole(ctx.roles, "consejo");
  if (!role) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const found = await withService(ctx, async (svc) => {
    if (!(await svc.get(ctx.copropertyId, id))) return null;
    return svc.events(ctx.copropertyId, id);
  });
  if (!found) return notFound();
  return Response.json({
    items: found.map((e) => ({
      seq: e.seq,
      action: e.action,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      actorRole: e.actorRole,
      occurredAt: e.occurredAt.toISOString(),
    })),
  });
}

export async function handleConvivenciaFineProposal(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!staffActorRole(ctx.roles, "admin") && !staffActorRole(ctx.roles, "consejo")) {
    return errorResponse("forbiddenRole");
  }
  if (!UUID_RE.test(id)) return notFound();
  const r = await withService(ctx, (svc) => svc.fineChargeProposal(ctx.copropertyId, id));
  if (!r.ok) return policyFailure(r);
  return Response.json({
    proposal: { ...r.value, amountMinor: r.value.amountMinor.toString() },
  });
}

export async function handleNotifyConvivenciaCase(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "admin");
  if (!actorRole) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const recipientUnitId = str(body, "recipient_unit_id");
  if (!recipientUnitId || !UUID_RE.test(recipientUnitId)) return invalid("recipient_unit_id");
  const facts = str(body, "facts");
  if (!facts) return invalid("facts");
  const norm = str(body, "norm");
  if (!norm) return invalid("norm");
  const deliveredAt = isoDate(body, "delivered_at");
  if (!deliveredAt) return invalid("delivered_at");

  const r = await withService(ctx, (svc) =>
    svc.notify(ctx.copropertyId, id, { role: actorRole }, { recipientUnitId, facts, norm, deliveredAt }),
  );
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: caseView(r.value) });
}

export async function handleSubmitDescargos(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  // Role gate before body parsing, like the staff handlers above: a wrong role answers 403 even on an invalid body.
  if (!isResidentRole(ctx.roles)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const text = str(body, "text");
  if (!text) return invalid("text");
  const refs = body.attachment_refs ?? [];
  if (!Array.isArray(refs) || refs.some((x) => typeof x !== "string")) return invalid("attachment_refs");

  const r = await withService(ctx, async (svc) => {
    const actor = await affectedActor(ctx, async () => {
      const s = await svc.get(ctx.copropertyId, id);
      return s?.affectedUnitId ?? null;
    });
    if (actor instanceof Response) return actor;
    return svc.submitDescargos(ctx.copropertyId, id, actor, {
      text,
      attachmentRefs: refs as string[],
      submittedAt: new Date(),
    });
  });
  if (r instanceof Response) return r;
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: partyView(r.value) });
}

export async function handleRecordConvivenciaCommittee(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "comite");
  if (!actorRole) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const actId = str(body, "act_id");
  if (!actId) return invalid("act_id");
  const recommendation = str(body, "recommendation");
  if (!recommendation) return invalid("recommendation");

  const r = await withService(ctx, (svc) =>
    svc.recordCommittee(ctx.copropertyId, id, { role: actorRole }, {
      actId,
      recordedAt: new Date(),
      recommendation: recommendation as Recommendation,
    }),
  );
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: caseView(r.value) });
}

/**
 * Due-process gate on the HTTP path: the decision goes through policy.decide (every gap listed in `missing`), and the
 * Postgres trigger and CHECKs on convivencia_sanction repeat it at storage. A null fine cap fails closed.
 */
export async function handleDecideConvivenciaCase(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "consejo");
  if (!actorRole) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const kind = str(body, "kind");
  if (!kind) return invalid("kind");
  const motivation = str(body, "motivation");
  if (!motivation) return invalid("motivation");
  const noticeDeliveredAt = isoDate(body, "notice_delivered_at");
  if (!noticeDeliveredAt) return invalid("notice_delivered_at");
  const amountMinor = minor(body, "amount_minor");
  if (amountMinor === null) return invalid("amount_minor");
  const monthlyDuesMinor = minor(body, "monthly_dues_minor");
  if (monthlyDuesMinor === null) return invalid("monthly_dues_minor");
  const asambleaActaId = str(body, "asamblea_acta_id") ?? undefined;

  const r = await withService(ctx, (svc) =>
    svc.decide(ctx.copropertyId, id, { role: actorRole }, {
      kind: kind as Recommendation,
      motivation,
      decidedAt: new Date(),
      noticeDeliveredAt,
      asambleaActaId,
      amountMinor: amountMinor ?? undefined,
      monthlyDuesMinor: monthlyDuesMinor ?? undefined,
    }),
  );
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: caseView(r.value) });
}

export async function handleAppealConvivenciaCase(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  // Role gate before body parsing, like the staff handlers above: a wrong role answers 403 even on an invalid body.
  if (!isResidentRole(ctx.roles)) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const grounds = str(body, "grounds");
  if (!grounds) return invalid("grounds");

  const r = await withService(ctx, async (svc) => {
    const actor = await affectedActor(ctx, async () => {
      const s = await svc.get(ctx.copropertyId, id);
      return s?.affectedUnitId ?? null;
    });
    if (actor instanceof Response) return actor;
    return svc.appeal(ctx.copropertyId, id, actor, { filedAt: new Date(), grounds });
  });
  if (r instanceof Response) return r;
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: partyView(r.value) });
}

export async function handleResolveConvivenciaAppeal(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "consejo");
  if (!actorRole) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const result = str(body, "result");
  if (result !== "confirm" && result !== "revoke") return invalid("result");
  const motivation = str(body, "motivation");
  if (!motivation) return invalid("motivation");

  const r = await withService(ctx, (svc) =>
    svc.resolveAppeal(ctx.copropertyId, id, { role: actorRole }, {
      decidedAt: new Date(),
      result,
      motivation,
    }),
  );
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: caseView(r.value) });
}

export async function handleCloseConvivenciaCase(request: Request, id: string): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  const actorRole = staffActorRole(ctx.roles, "admin");
  if (!actorRole) return errorResponse("forbiddenRole");
  if (!UUID_RE.test(id)) return notFound();
  const r = await withService(ctx, (svc) =>
    svc.close(ctx.copropertyId, id, { role: actorRole }, { at: new Date() }),
  );
  if (!r.ok) return policyFailure(r);
  return Response.json({ case: caseView(r.value) });
}

