// Comparación del secreto compartido entre FreeRADIUS y la API en tiempo constante.
import { timingSafeEqual } from "node:crypto";

export function sharedSecretMatches(presented: string | null, expected: string | undefined): boolean {
  if (!expected || expected.length < 32 || !presented) return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
