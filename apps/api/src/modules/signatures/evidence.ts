// M36 evidence seal (RN-11). The sealed PDF itself is produced by the PDF pipeline (M36-4, not in this slice),
// so the sealed hash covers the canonical evidence manifest: the original document hash plus every signature's
// OTP/IP/user-agent hashes and timestamp, in a fixed order. Editing any persisted fact changes the seal.
import { createHash } from "node:crypto";

export const EVIDENCE_MANIFEST_VERSION = "gestiaph-sign-evidence-v1";

export type SealingSignature = {
  otpHash: string;
  ipHash: string;
  userAgentHash: string;
  signedAt: Date;
};

/** Deterministic sealed hash of one envelope's evidence. Same input => same hash; any change changes it. */
export function sealedPdfSha256(input: {
  envelopeId: string;
  originalPdfSha256: string;
  signatures: readonly SealingSignature[];
}): string {
  const ordered = [...input.signatures].sort(
    (a, b) => a.signedAt.getTime() - b.signedAt.getTime() || a.otpHash.localeCompare(b.otpHash),
  );
  const lines = [
    EVIDENCE_MANIFEST_VERSION,
    input.envelopeId,
    input.originalPdfSha256,
    ...ordered.map(
      (s) => `${s.signedAt.toISOString()}|${s.otpHash}|${s.ipHash}|${s.userAgentHash}`,
    ),
  ];
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}
