// M4 custody flow: notify, deliver (OTP or signature) and return. Rules come from parcel-policy.ts and parcel-otp.ts; this file
// orders the checks and calls the store. Every outcome is a value, so the HTTP layer maps it to one status code.
import type { TenantContext } from "../../tenant/types.ts";
import { checkDeliveryProof, checkTransition, isRepeatNotify, type DeliveryProof, type ParcelStatus } from "./parcel-policy.ts";
import { generateOtp, hashOtp, isOtpExpired, isOtpLocked, OTP_POLICY, otpMatches } from "./parcel-otp.ts";
import { currentParcelOtpDelivery, type ParcelOtpDelivery } from "./parcel-otp-delivery.ts";
import {
  findCustodyEventByKey,
  findParcelForCustody,
  recordOtpAttempt,
  toParcel,
  transitionParcel,
  type ParcelPending,
  type ParcelTransitionOutcome,
} from "./store.ts";

export type CustodyResult =
  | { kind: "ok" | "replayed"; parcel: ParcelPending }
  | {
      kind:
        | "not_found"
        | "invalid_transition"
        | "idempotency_key_conflict"
        | "delivery_proof_required"
        | "otp_invalid"
        | "otp_expired"
        | "otp_locked";
    };

const FAIL = (kind: Exclude<CustodyResult["kind"], "ok" | "replayed">): CustodyResult => ({ kind });

async function currentParcel(ctx: TenantContext, parcelId: string): Promise<ParcelPending | undefined> {
  const row = await findParcelForCustody(ctx, parcelId);
  return row ? toParcel(row) : undefined;
}

/** Interprets a compare-and-set outcome after a conflict: a concurrent request with the same key may have won. */
async function afterMove(
  ctx: TenantContext,
  parcelId: string,
  outcome: ParcelTransitionOutcome,
  okKind: "ok",
  key: string | null,
  target: "notified" | "delivered" | "returned",
): Promise<CustodyResult> {
  if (outcome === "not_found") return FAIL("not_found");
  if (outcome === "conflict") {
    const replay = key ? await findCustodyEventByKey(ctx, key) : undefined;
    if (replay && replay.parcelId === parcelId && replay.toStatus === target) {
      const parcel = await currentParcel(ctx, parcelId);
      if (parcel) return { kind: "replayed", parcel };
    }
    return FAIL("invalid_transition");
  }
  const parcel = await currentParcel(ctx, parcelId);
  if (!parcel) return FAIL("not_found");
  return { kind: okKind, parcel };
}

/**
 * Idempotent replay for deliver and return. Same key, same parcel and same target: the stored parcel (200). Same key used
 * for anything else: 409 idempotency_key_conflict. Undefined when the key is new.
 */
async function replayByKey(
  ctx: TenantContext,
  parcelId: string,
  key: string,
  target: "delivered" | "returned",
): Promise<CustodyResult | undefined> {
  const stored = await findCustodyEventByKey(ctx, key);
  if (!stored) return undefined;
  if (stored.parcelId !== parcelId || stored.toStatus !== target) return FAIL("idempotency_key_conflict");
  const parcel = await currentParcel(ctx, parcelId);
  return parcel ? { kind: "replayed", parcel } : FAIL("not_found");
}

/**
 * RN-1/RN-4: received -> notified. Generates the OTP, stores only its HMAC and expiry, and hands the plain code to the
 * delivery port after the move has committed. The code is never written to a row, a domain event or a log. A repeated
 * notify on a notified parcel answers the stored parcel and sends nothing again.
 */
export async function notifyParcel(
  ctx: TenantContext,
  parcelId: string,
  pepper: string,
  now: Date,
  delivery: ParcelOtpDelivery = currentParcelOtpDelivery(),
): Promise<CustodyResult> {
  const row = await currentParcel(ctx, parcelId);
  if (!row) return FAIL("not_found");
  if (isRepeatNotify(row.status)) return { kind: "replayed", parcel: row };
  if (checkTransition(row.status, "notify", ctx.roles).ok === false) return FAIL("invalid_transition");

  const otpCode = generateOtp();
  const otpExpiresAt = new Date(now.getTime() + OTP_POLICY.ttlMs);
  const outcome = await transitionParcel(ctx, parcelId, "received", "notified", {
    notifiedAt: now,
    otpHash: hashOtp(pepper, ctx.copropertyId, parcelId, otpCode),
    otpExpiresAt,
  }, now);
  const result = await afterMove(ctx, parcelId, outcome, "ok", null, "notified");
  // Only the request that moved the parcel delivers the code; a lost race (conflict) delivers nothing.
  if (outcome === "ok") {
    await delivery.send({ coproperty: ctx.copropertyId, unitId: row.unit_id, parcelId, code: otpCode, expiresAt: otpExpiresAt });
  }
  return result;
}

export type DeliverInput = { deliveredToPerson: string; proof: DeliveryProof; clientEventId: string };

/**
 * RN-2/RN-3/D-6: notified -> delivered. Order: replay by key, then 404, then state (409), then the proof. An OTP is checked
 * against its hash, expiry and attempt limit; a wrong code is counted and refused, and the count persists.
 */
export async function deliverParcel(
  ctx: TenantContext,
  parcelId: string,
  input: DeliverInput,
  pepper: string,
  now: Date,
): Promise<CustodyResult> {
  const replay = await replayByKey(ctx, parcelId, input.clientEventId, "delivered");
  if (replay) return replay;

  const row = await findParcelForCustody(ctx, parcelId);
  if (!row) return FAIL("not_found");
  if (checkTransition(row.status as ParcelStatus, "deliver", ctx.roles).ok === false) {
    return FAIL("invalid_transition");
  }
  const proofCheck = checkDeliveryProof(input.deliveredToPerson, input.proof);
  if (!proofCheck.ok) return FAIL("delivery_proof_required");

  if (input.proof.method === "otp") {
    if (isOtpLocked(row.otpAttempts)) return FAIL("otp_locked");
    if (isOtpExpired(row.otpExpiresAt, now) || !row.otpHash) return FAIL("otp_expired");
    const candidate = hashOtp(pepper, ctx.copropertyId, parcelId, input.proof.otpCode.trim());
    if (!otpMatches(row.otpHash, candidate)) {
      const attempts = await recordOtpAttempt(ctx, parcelId);
      return FAIL(isOtpLocked(attempts) ? "otp_locked" : "otp_invalid");
    }
  }

  const outcome = await transitionParcel(
    ctx,
    parcelId,
    "notified",
    "delivered",
    {
      deliveredAt: now,
      deliveredToPerson: input.deliveredToPerson.trim(),
      deliveryProofMethod: input.proof.method,
      signatureRef: input.proof.method === "signature" ? input.proof.signatureRef.trim() : undefined,
      clientEventId: input.clientEventId,
    },
    now,
  );
  return afterMove(ctx, parcelId, outcome, "ok", input.clientEventId, "delivered");
}

export type ReturnInput = { reason: "plazo_vencido" | "rechazo" | "otro"; clientEventId: string };

/** RN-2: notified -> returned, by admin_ph. Replay by key is handled as for deliver. */
export async function returnParcel(ctx: TenantContext, parcelId: string, input: ReturnInput, now: Date): Promise<CustodyResult> {
  const replay = await replayByKey(ctx, parcelId, input.clientEventId, "returned");
  if (replay) return replay;

  const row = await currentParcel(ctx, parcelId);
  if (!row) return FAIL("not_found");
  if (checkTransition(row.status, "return", ctx.roles).ok === false) return FAIL("invalid_transition");

  const outcome = await transitionParcel(
    ctx,
    parcelId,
    "notified",
    "returned",
    { clientEventId: input.clientEventId, reason: input.reason },
    now,
  );
  return afterMove(ctx, parcelId, outcome, "ok", input.clientEventId, "returned");
}
