// M36 delivery of the signature OTP [D-5 pendente: canal não decidido]. The plain code is handed to this port
// in-process, right after the issue transaction commits, and must never be persisted: no row, no domain event,
// no log line. Only the HMAC (otp.ts) is stored.
//
// TODO(D-5): the real notifications adapter (email/SMS/WhatsApp to the signer) is plugged in here by replacing
// the default with setSignatureOtpDelivery() at boot. Until then the default stub delivers nothing, logs nothing
// and records nothing, so an issued OTP has no channel outside the test harness.

export type SignatureOtpDeliveryInput = {
  /** Coproperty id of the envelope (tenant scope). */
  coproperty: string;
  envelopeId: string;
  /** Signer row id (not the person id: the delivery adapter does not need the identity). */
  signerId: string;
  /** Plain six-digit code. Adapters must use it for delivery only and drop it afterwards. */
  code: string;
  expiresAt: Date;
};

export interface SignatureOtpDelivery {
  send(input: SignatureOtpDeliveryInput): Promise<void>;
}

/** Default adapter until D-5: accepts the code and does nothing with it. */
export const stubSignatureOtpDelivery: SignatureOtpDelivery = {
  async send(): Promise<void> {},
};

let active: SignatureOtpDelivery = stubSignatureOtpDelivery;

/** The port the next OTP issue uses. */
export function currentSignatureOtpDelivery(): SignatureOtpDelivery {
  return active;
}

/** Swaps the adapter (boot wiring for D-5, and tests that capture the code). Passing undefined restores the stub. */
export function setSignatureOtpDelivery(port: SignatureOtpDelivery | undefined): void {
  active = port ?? stubSignatureOtpDelivery;
}
