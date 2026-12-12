/**
 * M61 follow-up (L0): proposals priced on a lead, their status moves, and the full contact reveal.
 * - A proposal can be drafted while the lead is `qualified` or in `proposal`; versions count up per lead.
 * - Sales moves a proposal draft -> sent -> accepted | rejected. Rows are never deleted.
 * - Contact PII stays masked in lists (sales.ts). The full contact is returned only by the reveal endpoint,
 *   which needs a reason and writes an append-only audit row in the same transaction (T-5).
 */
import { sql } from "drizzle-orm";
import { Role } from "../../auth/roles.ts";
import { runAsPlatformRole } from "./guard.ts";
import type { DbTx } from "../../tenant/rls.ts";
import { SALES_PLAN_CODES } from "./sales.ts";

const SALES_ROLES = [Role.PLATFORM_SALES];
const READ_PROPOSAL_ROLES = [Role.PLATFORM_SALES, Role.PLATFORM_OPERATOR, Role.PLATFORM_FINANCE];
const REVEAL_ROLES = [Role.PLATFORM_SALES];

export const PROPOSAL_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

/** RN-P1: allowed status moves. `draft` is the only state that can be sent. */
const PROPOSAL_TRANSITIONS: Record<ProposalStatus, readonly ProposalStatus[]> = {
  draft: ["sent"],
  sent: ["accepted", "rejected"],
  accepted: [],
  rejected: [],
};

/** Stages from which a proposal may be drafted. A won or lost lead is closed. */
const DRAFTABLE_STAGES = ["qualified", "proposal"] as const;

const REASON_MIN = 10;
const REASON_MAX = 500;
const AMOUNT_MAX = 1_000_000_000_000; // 10^12 cents, a guard against typos, not a price.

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ProposalRow = {
  id: string;
  lead_id: string;
  version: number;
  status: ProposalStatus;
  plan_code: string;
  amount_cents: string | null;
  sent_at: string | null;
  accepted_at: string | null;
  created_at: string;
};

function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

/** Shape a proposal row for output. amount_cents stays a string so bigint values survive JSON. */
export function toProposalRow(row: Record<string, unknown>): ProposalRow {
  return {
    id: String(row.id),
    lead_id: String(row.lead_id),
    version: Number(row.version),
    status: String(row.status) as ProposalStatus,
    plan_code: String(row.plan_code),
    amount_cents: row.amount_cents === null || row.amount_cents === undefined ? null : String(row.amount_cents),
    sent_at: toIso(row.sent_at),
    accepted_at: toIso(row.accepted_at),
    created_at: toIso(row.created_at) ?? "",
  };
}

/** RN-P2: a status move is legal only along PROPOSAL_TRANSITIONS. Returns a 409 response or null. */
export function checkProposalTransition(from: ProposalStatus, to: ProposalStatus): Response | null {
  if (PROPOSAL_TRANSITIONS[from].includes(to)) return null;
  return err("invalid_transition", `Un propuesta en ${from} no puede pasar a ${to}.`, 409);
}

export function parseAmount(value: unknown): number | null | Response {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > AMOUNT_MAX) {
    return err("invalid_amount", "amount_cents debe ser un entero entre 0 y 10^12.", 422);
  }
  return value;
}

/** POST /v1/platform/sales/leads/:id/proposals {plan_code, amount_cents?}. Drafts the next version for the lead. */
export function handleCreateProposal(request: Request, leadId: string): Promise<Response> {
  return runAsPlatformRole(request, SALES_ROLES, async (tx: DbTx) => {
    if (!UUID_RE.test(leadId)) return err("not_found", "Lead no encontrado.", 404);
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const plan = body.plan_code;
    if (typeof plan !== "string" || !(SALES_PLAN_CODES as readonly string[]).includes(plan)) {
      return err("invalid_plan", `plan_code debe ser uno de: ${SALES_PLAN_CODES.join(", ")}.`, 422);
    }
    const amount = parseAmount(body.amount_cents);
    if (amount instanceof Response) return amount;

    const leads = await tx.execute(sql`select stage from platform_lead where id = ${leadId}`);
    const [lead] = leads as unknown as { stage: string }[];
    if (!lead) return err("not_found", "Lead no encontrado.", 404);
    if (!(DRAFTABLE_STAGES as readonly string[]).includes(lead.stage)) {
      return err("invalid_stage", `Solo se puede redactar una propuesta en qualified o proposal; el lead está en ${lead.stage}.`, 409);
    }
    const versions = await tx.execute(sql`
      select coalesce(max(version), 0) + 1 as next from platform_proposal where lead_id = ${leadId}
    `);
    const next = Number((versions as unknown as { next: number }[])[0]?.next ?? 1);
    const rows = await tx.execute(sql`
      insert into platform_proposal (lead_id, version, status, plan_code, amount_cents)
      values (${leadId}, ${next}, 'draft', ${plan}, ${amount})
      returning id, lead_id, version, status, plan_code, amount_cents, sent_at, accepted_at, created_at
    `);
    const [row] = rows as unknown as Record<string, unknown>[];
    if (!row) return err("internal_error", "No se pudo crear la propuesta.", 500);
    return Response.json({ proposal: toProposalRow(row) }, { status: 201 });
  });
}

/** GET /v1/platform/sales/leads/:id/proposals. Sales, operator and finance. Newest version first. */
export function handleListProposals(request: Request, leadId: string): Promise<Response> {
  return runAsPlatformRole(request, READ_PROPOSAL_ROLES, async (tx: DbTx) => {
    if (!UUID_RE.test(leadId)) return err("not_found", "Lead no encontrado.", 404);
    const leads = await tx.execute(sql`select id from platform_lead where id = ${leadId}`);
    if ((leads as unknown as unknown[]).length === 0) return err("not_found", "Lead no encontrado.", 404);
    const rows = await tx.execute(sql`
      select id, lead_id, version, status, plan_code, amount_cents, sent_at, accepted_at, created_at
      from platform_proposal where lead_id = ${leadId} order by version desc
    `);
    return Response.json({
      proposals: (rows as unknown as Record<string, unknown>[]).map(toProposalRow),
    });
  });
}

/** PATCH /v1/platform/sales/proposals/:id/status {status}. Sales only. Moves along PROPOSAL_TRANSITIONS. */
export function handleSetProposalStatus(request: Request, id: string): Promise<Response> {
  return runAsPlatformRole(request, SALES_ROLES, async (tx: DbTx) => {
    if (!UUID_RE.test(id)) return err("not_found", "Propuesta no encontrada.", 404);
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const to = body.status;
    if (typeof to !== "string" || !(PROPOSAL_STATUSES as readonly string[]).includes(to)) {
      return err("invalid_status", `status debe ser uno de: ${PROPOSAL_STATUSES.join(", ")}.`, 422);
    }
    const current = await tx.execute(sql`select status from platform_proposal where id = ${id}`);
    const [row] = current as unknown as { status: ProposalStatus }[];
    if (!row) return err("not_found", "Propuesta no encontrada.", 404);
    const blocked = checkProposalTransition(row.status, to as ProposalStatus);
    if (blocked) return blocked;
    const updated = await tx.execute(sql`
      update platform_proposal
      set status = ${to},
          sent_at = case when ${to} = 'sent' then now() else sent_at end,
          accepted_at = case when ${to} = 'accepted' then now() else accepted_at end
      where id = ${id} and status = ${row.status}
      returning id, lead_id, version, status, plan_code, amount_cents, sent_at, accepted_at, created_at
    `);
    const [next] = updated as unknown as Record<string, unknown>[];
    if (!next) return err("invalid_transition", "La propuesta cambió de estado; reintenta.", 409);
    return Response.json({ proposal: toProposalRow(next) });
  });
}

/**
 * POST /v1/platform/sales/leads/:id/contact-reveal {reason}. Sales only.
 * Returns the full contact and writes the audit row in the same transaction, so a read is never unaudited.
 */
export function handleContactReveal(request: Request, leadId: string): Promise<Response> {
  return runAsPlatformRole(request, REVEAL_ROLES, async (tx: DbTx, operator) => {
    if (!UUID_RE.test(leadId)) return err("not_found", "Lead no encontrado.", 404);
    const body = await readBody(request);
    if (body instanceof Response) return body;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (reason.length < REASON_MIN || reason.length > REASON_MAX) {
      return err("invalid_reason", `reason debe tener entre ${REASON_MIN} y ${REASON_MAX} caracteres.`, 422);
    }
    const leads = await tx.execute(sql`
      select id, contact_name, contact_email, contact_phone from platform_lead where id = ${leadId}
    `);
    const [lead] = leads as unknown as { id: string; contact_name: string; contact_email: string; contact_phone: string | null }[];
    if (!lead) return err("not_found", "Lead no encontrado.", 404);
    await tx.execute(sql`
      insert into platform_lead_contact_reveal (lead_id, actor_id, reason)
      values (${leadId}, ${operator.userId}, ${reason})
    `);
    return Response.json({
      lead: {
        id: lead.id,
        contact_name: lead.contact_name,
        contact_email: lead.contact_email,
        contact_phone: lead.contact_phone,
      },
      revealed: true,
    });
  });
}

/** Stages a lead may be in while a proposal is drafted (read by tests). */
export const PROPOSAL_DRAFTABLE_STAGES = DRAFTABLE_STAGES;
