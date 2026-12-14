/**
 * Payment reference format (M9): the merchant reference sent to Wompi embeds
 * the coproperty id, so a signed webhook can be routed to its tenant without a
 * cross-tenant lookup (payment_intents is FORCE RLS). The token keeps the
 * reference unique per coproperty; the prefix makes it recognizable.
 *
 * `GPH-<coproperty uuid>-<8 uppercase alphanumeric>` (50 characters, below the
 * 120-character limit of the checkout route).
 */
const UUID_BODY = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID = new RegExp(`^${UUID_BODY}$`, "i");
const TOKEN = /^[A-Z0-9]{8}$/;
const PREFIX = "GPH";

export class PaymentReferenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentReferenceError";
  }
}

/** Builds a reference from a tenant id and an 8-character token (deterministic for seeds and tests). */
export function paymentReference(copropertyId: string, token: string): string {
  const tenant = copropertyId.trim().toLowerCase();
  if (!UUID.test(tenant)) throw new PaymentReferenceError("copropertyId must be a UUID");
  const normalized = token.trim().toUpperCase();
  if (!TOKEN.test(normalized)) {
    throw new PaymentReferenceError("token must be 8 uppercase alphanumeric characters");
  }
  return `${PREFIX}-${tenant}-${normalized}`;
}

/** Builds a fresh reference for a new intent. */
export function newPaymentReference(copropertyId: string): string {
  const token = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return paymentReference(copropertyId, token);
}

/** Returns the coproperty id encoded in a reference, or null when the format is unknown. */
export function parsePaymentReference(reference: string): { copropertyId: string } | null {
  const match = new RegExp(`^${PREFIX}-(${UUID_BODY})-([A-Z0-9]{8})$`, "i").exec(reference.trim());
  if (!match?.[1] || !TOKEN.test(match[2] ?? "")) return null;
  return { copropertyId: match[1].toLowerCase() };
}
