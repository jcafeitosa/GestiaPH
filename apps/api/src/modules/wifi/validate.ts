// Validação pura das credenciais de hotspot do residente (M70 §4.1). Sem base de dados: testável sozinha.
import { GUEST_USERNAME } from "./guest-password.ts";
export const WIFI_USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
export const WIFI_PASSWORD_MIN = 12;
export const WIFI_PASSWORD_MAX = 128;
/** Limite de credenciais ativas por residente e copropiedad (M70 §4.1, device_limit_per_unit). */
export const WIFI_MAX_CREDENTIALS_PER_RESIDENT = 3;

// Lista curta de senhas comuns. A lista completa entra com a fatia de hardening.
const COMMON_PASSWORDS = new Set([
  "123456789012",
  "password1234",
  "contraseña1234",
  "qwertyuiop12",
  "administrador",
  "copropiedad12",
]);

export type CredentialInput = { username: string; password: string };

export type CredentialValidation =
  | { ok: true; value: CredentialInput }
  | { ok: false; field: "username" | "password" };

export function validateResidentPassword(password: unknown): password is string {
  if (typeof password !== "string") return false;
  if (password.length < WIFI_PASSWORD_MIN || password.length > WIFI_PASSWORD_MAX) return false;
  if (password !== password.trim()) return false;
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return false;
  return true;
}

export function parseCredentialInput(body: Record<string, unknown>): CredentialValidation {
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  // RF-180: `gest` é o login de convidado derivado (senha diária), nunca uma credencial de residente.
  if (!WIFI_USERNAME_RE.test(username) || username === GUEST_USERNAME) return { ok: false, field: "username" };
  if (!validateResidentPassword(body.password)) return { ok: false, field: "password" };
  return { ok: true, value: { username, password: body.password } };
}
