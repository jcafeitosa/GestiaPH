/** PII masking for platform responses (M2 §8: no e-mail, name or IP in clear text). */

/** "juan.perez@example.com" -> "j***@example.com". */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

/** "Juan Pérez Gómez" -> "J*** P*** G***". */
export function maskName(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "***";
  return words.map((w) => `${w[0]}***`).join(" ");
}
