/**
 * M61 public pilot-lead intake. The marketing site posts the pilot form without a platform session.
 *   POST /v1/public/pilot-leads
 *   body { name, email, company, coproperty_count, consent: true, consent_text, consent_version, website? }
 * `website` is a honeypot: humans never see it, so a filled value is a bot and is accepted silently and dropped.
 * Rate limit: 5 submissions per hour per client IP (salted hash, never the address). Duplicates (same e-mail and
 * company) answer the same 202, so the endpoint does not reveal which leads already exist.
 * The lead lands unassigned in stage 'new' with source 'pilot_form'; sales picks it from the pipeline.
 * Ley 1581: the consent text and version the visitor accepted are stored with the lead (append-only).
 */
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { env } from "../../env.ts";
import { clientIp } from "../../tenant/audit.ts";

export const PILOT_RATE_MAX = 5;
export const PILOT_RATE_WINDOW_SECONDS = 3600;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type PilotLeadInput = {
  name: string;
  email: string;
  company: string;
  coproperty_count: number;
  consent_text: string;
  consent_version: string;
  honeypot: boolean;
};

function err(code: string, message: string, status: number, headers?: Record<string, string>): Response {
  return Response.json({ error: code, message }, { status, headers });
}

/** Validates the body. Returns the clean input or a 422 response naming the first bad field. */
export function parsePilotLead(raw: unknown): PilotLeadInput | Response {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return err("invalid_body", "El cuerpo debe ser un objeto JSON.", 422);
  }
  const b = raw as Record<string, unknown>;
  const text = (v: unknown, min: number, max: number): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    return t.length >= min && t.length <= max ? t : null;
  };
  const name = text(b.name, 2, 120);
  if (!name) return err("invalid_name", "El nombre debe tener entre 2 y 120 caracteres.", 422);
  const email = text(b.email, 5, 254)?.toLowerCase() ?? null;
  if (!email || !EMAIL_RE.test(email)) return err("invalid_email", "El correo electrónico no es válido.", 422);
  const company = text(b.company, 2, 200);
  if (!company) return err("invalid_company", "La empresa o administradora debe tener entre 2 y 200 caracteres.", 422);
  const count = b.coproperty_count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1 || count > 100000) {
    return err("invalid_coproperty_count", "El número de copropiedades debe ser un entero entre 1 y 100000.", 422);
  }
  if (b.consent !== true) {
    return err("consent_required", "Debes aceptar la política de tratamiento de datos (Ley 1581).", 422);
  }
  const consentText = text(b.consent_text, 10, 4000);
  if (!consentText) return err("invalid_consent_text", "Falta el texto de autorización aceptado.", 422);
  const consentVersion = text(b.consent_version, 1, 32);
  if (!consentVersion) return err("invalid_consent_version", "Falta la versión de la autorización.", 422);
  const honeypot = typeof b.website === "string" && b.website.trim().length > 0;
  return { name, email, company, coproperty_count: count, consent_text: consentText, consent_version: consentVersion, honeypot };
}

/** Salted SHA-256 of the client IP. Requests with no proxy header share one strict bucket. */
export function ipBucket(request: Request): string {
  const ip = clientIp(request) ?? "no-ip";
  return createHash("sha256").update(`pilot-lead:${env.BETTER_AUTH_SECRET}:${ip}`).digest("hex");
}

/** Counts one hit in the current window and returns the hits so far. Runs in its own transaction so refusals count. */
async function countHit(bucket: string): Promise<number> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.platform_intake', 'pilot_form', true)`);
    await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
    const rows = await tx.execute(sql`
      insert into platform_intake_rate (bucket, window_start, hits) values (${bucket}, now(), 1)
      on conflict (bucket) do update set
        hits = case when platform_intake_rate.window_start < now() - make_interval(secs => ${PILOT_RATE_WINDOW_SECONDS})
                    then 1 else platform_intake_rate.hits + 1 end,
        window_start = case when platform_intake_rate.window_start < now() - make_interval(secs => ${PILOT_RATE_WINDOW_SECONDS})
                    then now() else platform_intake_rate.window_start end
      returning hits
    `);
    return Number((rows as unknown as { hits: number }[])[0]?.hits ?? 0);
  });
}

/** POST /v1/public/pilot-leads. Public. 202 when accepted (also for duplicates and honeypot hits). */
export async function handlePilotLead(request: Request): Promise<Response> {
  const bucket = ipBucket(request);
  const hits = await countHit(bucket);
  if (hits > PILOT_RATE_MAX) {
    return err("rate_limited", "Demasiadas solicitudes. Inténtalo más tarde.", 429, {
      "retry-after": String(PILOT_RATE_WINDOW_SECONDS),
    });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return err("invalid_body", "El cuerpo debe ser JSON.", 422);
  }
  const input = parsePilotLead(raw);
  if (input instanceof Response) return input;
  if (input.honeypot) return Response.json({ accepted: true }, { status: 202 });

  await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.platform_intake', 'pilot_form', true)`);
    await tx.execute(sql`SET LOCAL ROLE gestiaph_app`);
    const rows = await tx.execute(sql`
      insert into platform_lead (company_name, contact_name, contact_email, source, stage, owner_id, country_code)
      values (${input.company}, ${input.name}, ${input.email}, 'pilot_form', 'new', null, 'CO')
      on conflict (contact_email, company_name) do nothing
      returning id
    `);
    const lead = (rows as unknown as { id: string }[])[0];
    if (!lead) return;
    await tx.execute(sql`
      insert into platform_lead_consent (lead_id, consent_text, consent_version, coproperty_count, ip_hash)
      values (${lead.id}, ${input.consent_text}, ${input.consent_version}, ${input.coproperty_count}, ${bucket})
    `);
  });
  return Response.json({ accepted: true }, { status: 202 });
}

export const PILOT_LEAD_PATH = "/v1/public/pilot-leads";

/** CORS for this route only: the marketing origin, POST, no credentials. Empty MARKETING_ORIGIN means no cross-origin access. */
function pilotLeadCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!env.MARKETING_ORIGIN || origin !== env.MARKETING_ORIGIN) return {};
  return { "access-control-allow-origin": origin, vary: "origin" };
}

export function pilotLeadPreflight(request: Request): Response {
  const headers = pilotLeadCorsHeaders(request);
  if (!headers["access-control-allow-origin"]) return new Response(null, { status: 204 });
  return new Response(null, {
    status: 204,
    headers: {
      ...headers,
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type",
      "access-control-max-age": "600",
    },
  });
}

export function withPilotLeadCors(request: Request, response: Response): Response {
  for (const [k, v] of Object.entries(pilotLeadCorsHeaders(request))) response.headers.set(k, v);
  return response;
}
