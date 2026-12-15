/**
 * M61 Ventas y CRM (L0): B2B leads, stage pipeline, and the won handoff to M59 (account in `provisioning`)
 * with a `platform.lead.won` outbox event. B2B only (RN-4): a lead needs a company.
 * Contact PII is masked in pipeline reads; the full e-mail is never returned by a list (T-5).
 */
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";
import { maskEmail, maskName } from "./mask.ts";
import type { DbTx } from "../../tenant/rls.ts";

const CREATE_ROLES = [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR];
const SALES_ROLES = [Role.PLATFORM_SALES];
const PIPELINE_ROLES = [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE];

export const LEAD_STAGES = ["new", "qualified", "proposal", "won", "lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
export const LEAD_SOURCES = ["referral", "website", "partner", "event", "other"] as const;
/** Plan codes sold through the funnel. Kept in step with the M59 plan_code values. */
export const SALES_PLAN_CODES = ["basic", "pro"] as const;

/** RN-1: allowed stage moves for PATCH .../stage. `won` only through POST .../won (RN-2). */
const STAGE_TRANSITIONS: Record<LeadStage, readonly LeadStage[]> = {
  new: ["qualified", "lost"],
  qualified: ["proposal", "lost"],
  proposal: ["lost"],
  won: [],
  lost: [],
};

const NAME_MIN = 2;
const COMPANY_MAX = 200;
const CONTACT_NAME_MAX = 120;
const PHONE_MAX = 30;
const EMAIL_MAX = 254;
// Explicit code points (#678): \s alone lets C0 controls, DEL and C1 (U+007F-U+009F, incl. U+0085 NEL) through. Mirrors pilot-lead.ts.
const EMAIL_RE = /^[^@\u0000-\u0020\u007F-\u009F\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+@[^@\u0000-\u0020\u007F-\u009F\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+\.[^@\u0000-\u0020\u007F-\u009F\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF]+$/;
const CONTROL_RE = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F]/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const PIPELINE_LIMIT = 50;

function err(code: string, message: string, status: number): Response {
  return Response.json({ error: code, message }, { status });
}

function asObject(body: unknown): Record<string, unknown> | null {
  return body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  try {
    const body = asObject(await request.json());
    return body ?? err("invalid_body", "El cuerpo debe ser un objeto JSON.", 400);
  } catch {
    return err("invalid_body", "El cuerpo debe ser un objeto JSON.", 400);
  }
}

export type LeadInput = {
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  source: (typeof LEAD_SOURCES)[number];
  countryCode: string;
};

/** Validates a lead body. RN-4: company_name is required; a lead without a company is rejected (T-3). */
export function parseLeadInput(body: Record<string, unknown>): LeadInput | Response {
  const company = typeof body.company_name === "string" ? body.company_name.trim() : "";
  if (CONTROL_RE.test(company)) return err("invalid_company", `company_name es obligatorio (empresa, ${NAME_MIN} a ${COMPANY_MAX} caracteres). El producto es B2B.`, 422);
  if (company.length < NAME_MIN || company.length > COMPANY_MAX) {
    return err("invalid_company", `company_name es obligatorio (empresa, ${NAME_MIN} a ${COMPANY_MAX} caracteres). El producto es B2B.`, 422);
  }
  const contactName = typeof body.contact_name === "string" ? body.contact_name.trim() : "";
  if (CONTROL_RE.test(contactName)) return err("invalid_contact", `contact_name debe tener entre ${NAME_MIN} y ${CONTACT_NAME_MAX} caracteres.`, 422);
  if (contactName.length < NAME_MIN || contactName.length > CONTACT_NAME_MAX) {
    return err("invalid_contact", `contact_name debe tener entre ${NAME_MIN} y ${CONTACT_NAME_MAX} caracteres.`, 422);
  }
  const email = typeof body.contact_email === "string" ? body.contact_email.trim().toLowerCase() : "";
  if (email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    return err("invalid_email", "contact_email no es un correo válido.", 422);
  }
  let phone: string | null = null;
  if (body.contact_phone !== undefined && body.contact_phone !== null) {
    if (typeof body.contact_phone !== "string" || body.contact_phone.length > PHONE_MAX) {
      return err("invalid_phone", `contact_phone debe tener máximo ${PHONE_MAX} caracteres.`, 422);
    }
    phone = body.contact_phone.trim() || null;
  }
  const source = body.source;
  if (typeof source !== "string" || !(LEAD_SOURCES as readonly string[]).includes(source)) {
    return err("invalid_source", `source debe ser uno de: ${LEAD_SOURCES.join(", ")}.`, 422);
  }
  const country = body.country_code ?? "CO";
  if (typeof country !== "string" || !COUNTRY_RE.test(country)) {
    return err("invalid_country", "country_code debe ser dos letras mayúsculas, por ejemplo CO.", 422);
  }
  return {
    companyName: company,
    contactName,
    contactEmail: email,
    contactPhone: phone,
    source: source as LeadInput["source"],
    countryCode: country,
  };
}

/** RN-1: returns null when `from` -> `to` is allowed, otherwise the 409 response. */
export function checkStageTransition(from: LeadStage, to: LeadStage): Response | null {
  if (to === "won") {
    return err("use_won_endpoint", "Para ganar un lead usa POST /v1/platform/sales/leads/:id/won.", 409);
  }
  if (STAGE_TRANSITIONS[from].includes(to)) return null;
  return err("invalid_transition", `No se puede pasar de ${from} a ${to}.`, 409);
}

/** POST /v1/platform/sales/leads. platform_sales or platform_operator. 201, or 422 on a bad body, or 409 duplicate. */
export function handleCreateLead(request: Request): Promise<Response> {
  return runAsPlatformRole(request, CREATE_ROLES, async (tx: DbTx, operator) => {
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const input = parseLeadInput(body);
    if (input instanceof Response) return input;
    const inserted = await tx.execute(sql`
      insert into platform_lead (id, company_name, contact_name, contact_email, contact_phone, source, owner_id, country_code)
      values (${randomUUID()}, ${input.companyName}, ${input.contactName}, ${input.contactEmail},
              ${input.contactPhone}, ${input.source}, ${operator.userId}, ${input.countryCode})
      on conflict (contact_email, company_name) do nothing
      returning id, company_name, stage, source, country_code, created_at
    `);
    const [row] = inserted as unknown as Record<string, unknown>[];
    if (!row) return err("duplicate_lead", "Ya existe un lead con ese correo y esa empresa.", 409);
    return Response.json(
      { lead: { id: row.id, company_name: row.company_name, stage: row.stage, source: row.source, country_code: row.country_code } },
      { status: 201 },
    );
  });
}

/** PATCH /v1/platform/sales/leads/:id/stage {stage}. platform_sales only. */
export function handleSetLeadStage(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, SALES_ROLES, async (tx: DbTx) => {
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const to = body.stage;
    if (typeof to !== "string" || !(LEAD_STAGES as readonly string[]).includes(to)) {
      return err("invalid_stage", `stage debe ser uno de: ${LEAD_STAGES.join(", ")}.`, 422);
    }
    const rows = await tx.execute(sql`select stage from platform_lead where id = ${id}`);
    const [current] = rows as unknown as { stage: LeadStage }[];
    if (!current) return err("not_found", "Lead no encontrado.", 404);
    const blocked = checkStageTransition(current.stage, to as LeadStage);
    if (blocked) return blocked;
    await tx.execute(sql`update platform_lead set stage = ${to} where id = ${id} and stage = ${current.stage}`);
    return Response.json({ lead: { id, stage: to } });
  });
}

/**
 * POST /v1/platform/sales/leads/:id/won {plan_code}. platform_sales only. Only a lead in `proposal` can be won (RN-1).
 * One transaction: lead -> won, opportunity row, M59 account in `provisioning` (RN-2), and the `platform.lead.won` outbox event.
 */
export function handleWinLead(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, SALES_ROLES, async (tx: DbTx, operator) => {
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const plan = body.plan_code;
    if (typeof plan !== "string" || !(SALES_PLAN_CODES as readonly string[]).includes(plan)) {
      return err("invalid_plan", `plan_code debe ser uno de: ${SALES_PLAN_CODES.join(", ")}.`, 422);
    }
    const rows = await tx.execute(sql`select stage, country_code from platform_lead where id = ${id}`);
    const [lead] = rows as unknown as { stage: LeadStage; country_code: string }[];
    if (!lead) return err("not_found", "Lead no encontrado.", 404);
    if (lead.stage !== "proposal") {
      return err("invalid_transition", `Solo un lead en proposal se puede ganar; está en ${lead.stage}.`, 409);
    }
    const won = await tx.execute(sql`
      update platform_lead set stage = 'won' where id = ${id} and stage = 'proposal' returning id
    `);
    if ((won as unknown as unknown[]).length === 0) return err("invalid_transition", "El lead cambió de etapa; reintenta.", 409);

    const opportunityId = randomUUID();
    await tx.execute(sql`
      insert into platform_opportunity (id, lead_id, plan_code, stage) values (${opportunityId}, ${id}, ${plan}, 'won')
    `);
    const accountId = randomUUID();
    await tx.execute(sql`
      insert into platform_client_account (id, kind, ref_id, status, plan_code, country_code, won_lead_id)
      values (${accountId}, 'management_company', null, 'provisioning', ${plan}, ${lead.country_code}, ${id}::uuid)
    `);
    await tx.execute(sql`
      insert into platform_outbox_event (topic, payload, actor_id)
      values ('platform.lead.won',
              jsonb_build_object('lead_id', ${id}::text, 'plan_code', ${plan}::text, 'account_id', ${accountId}::text),
              ${operator.userId})
    `);
    return Response.json(
      { account: { id: accountId, status: "provisioning", plan_code: plan }, lead: { id, stage: "won" } },
      { status: 201 },
    );
  });
}

/** Masks contact PII for list output. Full e-mail stays out of lists (T-5). */
export function maskLeadRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
    id: row.id,
    company_name: row.company_name,
    contact_name: maskName(String(row.contact_name ?? "")),
    contact_email: maskEmail(String(row.contact_email ?? "")),
    source: row.source,
    stage: row.stage,
    owner_id: row.owner_id,
    country_code: row.country_code,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
  };
}

/** GET /v1/platform/sales/pipeline?stage=. sales, operator or finance. Counts per stage and up to 50 masked leads. */
export function handlePipeline(request: Request): Promise<Response> {
  return runAsPlatformRole(request, PIPELINE_ROLES, async (tx: DbTx) => {
    const url = new URL(request.url);
    const stage = url.searchParams.get("stage");
    if (stage !== null && !(LEAD_STAGES as readonly string[]).includes(stage)) {
      return err("invalid_stage", `stage debe ser uno de: ${LEAD_STAGES.join(", ")}.`, 400);
    }
    const counts = await tx.execute(sql`
      select stage, count(*)::int as count from platform_lead group by stage
    `);
    const leads = await tx.execute(sql`
      select id, company_name, contact_name, contact_email, source, stage, owner_id, country_code, created_at
      from platform_lead
      where (${stage}::text is null or stage = ${stage})
      order by created_at desc, id desc
      limit ${PIPELINE_LIMIT}
    `);
    const byStage = Object.fromEntries(LEAD_STAGES.map((s) => [s, 0]));
    for (const row of counts as unknown as { stage: string; count: number }[]) byStage[row.stage] = row.count;
    return Response.json({
      stages: LEAD_STAGES.map((s) => ({ stage: s, count: byStage[s] ?? 0 })),
      leads: (leads as unknown as Record<string, unknown>[]).map(maskLeadRow),
    });
  });
}
