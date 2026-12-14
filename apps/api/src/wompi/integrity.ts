import { createHash } from "node:crypto";

/** Widget checkout — https://docs.wompi.co/docs/colombia/widget-checkout-web/ */
export function wompiCheckoutIntegritySignature(input: {
  reference: string;
  amountMinor: number;
  currency: string;
  integritySecret: string;
}): string {
  const amount = String(input.amountMinor);
  const payload = `${input.reference}${amount}${input.currency}${input.integritySecret}`;
  return createHash("sha256").update(payload, "utf8").digest("hex");
}