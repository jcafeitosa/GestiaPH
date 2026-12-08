import { createHash } from "node:crypto";

/** Widget checkout — https://docs.wompi.co/docs/colombia/widget-checkout-web/ */
export function wompiCheckoutIntegritySignature(input: {
  reference: string;
  amountInCents: number;
  currency: string;
  integritySecret: string;
}): string {
  const amount = String(input.amountInCents);
  const payload = `${input.reference}${amount}${input.currency}${input.integritySecret}`;
  return createHash("sha256").update(payload, "utf8").digest("hex");
}