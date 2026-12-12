// M4 delivery of the parcel OTP to the resident [DECIDIDO-CEO 2026-12-10, revogavel]. The plain code is handed to this port
// in-process, right after the notified move commits, and must never be persisted: no row, no domain event, no log line.
// Only the HMAC (parcel-otp.ts) is stored.
//
// TODO(M74): the real notifications adapter (push/SMS/email to the resident) is plugged in here by replacing the default
// with setParcelOtpDelivery() at boot. Until then the default stub delivers nothing, logs nothing and records nothing, so
// a notified parcel has no code outside the test harness. Resending is not defined yet: notify is idempotent (RN-4).

export type ParcelOtpDeliveryInput = {
  /** Coproperty id of the parcel (tenant scope). */
  coproperty: string;
  /** Recipient unit id, or null when the parcel's unit code did not resolve to a unit. */
  unitId: string | null;
  parcelId: string;
  /** Plain six-digit code. Adapters must use it for delivery only and drop it afterwards. */
  code: string;
  expiresAt: Date;
};

export interface ParcelOtpDelivery {
  send(input: ParcelOtpDeliveryInput): Promise<void>;
}

/** Default adapter until M74: accepts the code and does nothing with it. */
export const stubParcelOtpDelivery: ParcelOtpDelivery = {
  async send(): Promise<void> {},
};

let active: ParcelOtpDelivery = stubParcelOtpDelivery;

/** The port the custody flow uses for the next notify. */
export function currentParcelOtpDelivery(): ParcelOtpDelivery {
  return active;
}

/** Swaps the adapter (boot wiring for M74, and tests that capture the code). Passing undefined restores the stub. */
export function setParcelOtpDelivery(port: ParcelOtpDelivery | undefined): void {
  active = port ?? stubParcelOtpDelivery;
}
