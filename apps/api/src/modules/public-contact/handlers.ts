import { sendEmail } from "../../email/mailer.ts";
import { env } from "../../env.ts";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 120;
const MAX_COMPANY = 160;
const MAX_MESSAGE = 1000;
const MAX_UNITS = 100000;

type ContactBody = {
  name?: unknown;
  email?: unknown;
  company?: unknown;
  units?: unknown;
  message?: unknown;
};

function invalid(field: string, message: string): Response {
  return Response.json({ error: `invalid_${field}`, message }, { status: 400 });
}

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

/**
 * POST /v1/public/contact — demo request from the marketing site (no session).
 * Sends the lead to CONTACT_INBOX via email. Nothing is persisted in the database.
 */
export async function handleContactRequest(request: Request): Promise<Response> {
  let body: ContactBody;
  try {
    body = (await request.json()) as ContactBody;
  } catch {
    return Response.json({ error: "invalid_json", message: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const name = text(body.name, MAX_NAME);
  if (!name) return invalid("name", "Indique su nombre.");

  const email = text(body.email, 254);
  if (!email || !EMAIL_PATTERN.test(email)) return invalid("email", "Indique un correo válido.");

  const company = text(body.company, MAX_COMPANY);
  if (!company) return invalid("company", "Indique el nombre de su empresa o administradora.");

  const units = typeof body.units === "number" ? body.units : Number.NaN;
  if (!Number.isInteger(units) || units < 1 || units > MAX_UNITS) {
    return invalid("units", "Indique un número válido de unidades.");
  }

  const message = body.message === undefined || body.message === "" ? "" : text(body.message, MAX_MESSAGE);
  if (message === null) return invalid("message", "El mensaje es demasiado largo.");

  await sendEmail({
    to: env.CONTACT_INBOX,
    subject: `Solicitud de demostración: ${company}`,
    text: [
      `Nombre: ${name}`,
      `Correo: ${email}`,
      `Empresa: ${company}`,
      `Unidades gestionadas: ${units}`,
      "",
      message || "(sin mensaje)",
    ].join("\n"),
  });

  return Response.json({ status: "received" }, { status: 202 });
}
