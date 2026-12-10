// Validación pura del cadastro de plantão (M52-14). Sin base de datos: se prueba sola.
export const ONCALL_MAX_CONTACTS = 10;
const NAME_MAX = 200;
const PHONE_MAX = 40;
const SCHEDULE_MAX = 200;
// Dígitos, espacios, paréntesis y guion; con + opcional al inicio. Rechaza letras y marcado.
const PHONE_RE = /^\+?[0-9 ()\-]{5,40}$/;

export type OncallInput = {
  fullName: string;
  phone: string;
  schedule: string;
  escalationOrder: number;
};

function trimmed(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 && t.length <= max ? t : null;
}

/** Full payload for create. Returns null when any field is missing or out of range. */
export function parseOncallInput(body: Record<string, unknown>): OncallInput | null {
  const fullName = trimmed(body.fullName, NAME_MAX);
  const phone = trimmed(body.phone, PHONE_MAX);
  const schedule = trimmed(body.schedule, SCHEDULE_MAX);
  const order = body.escalationOrder;
  if (!fullName || !phone || !schedule) return null;
  if (typeof order !== "number" || !Number.isInteger(order) || order < 1 || order > ONCALL_MAX_CONTACTS) return null;
  // Phone: digits, spaces and common separators only. Rejects letters and injection-like text.
  if (!PHONE_RE.test(phone)) return null;
  return { fullName, phone, schedule, escalationOrder: order };
}

/** Partial payload for update: at least one valid field. Returns null when invalid or empty. */
export function parseOncallPatch(body: Record<string, unknown>): Partial<OncallInput> | null {
  const out: Partial<OncallInput> = {};
  if (body.fullName !== undefined) {
    const v = trimmed(body.fullName, NAME_MAX);
    if (!v) return null;
    out.fullName = v;
  }
  if (body.phone !== undefined) {
    const v = trimmed(body.phone, PHONE_MAX);
    if (!v || !PHONE_RE.test(v)) return null;
    out.phone = v;
  }
  if (body.schedule !== undefined) {
    const v = trimmed(body.schedule, SCHEDULE_MAX);
    if (!v) return null;
    out.schedule = v;
  }
  if (body.escalationOrder !== undefined) {
    const v = body.escalationOrder;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > ONCALL_MAX_CONTACTS) return null;
    out.escalationOrder = v;
  }
  return Object.keys(out).length > 0 ? out : null;
}
