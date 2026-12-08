import { createHash } from "node:crypto";

/** Dot path: `transaction.status` on nested objects. */
export function readPath(root: unknown, path: string): string {
  let current: unknown = root;
  for (const segment of path.split(".")) {
    if (current === null || current === undefined) return "";
    if (typeof current !== "object") return "";
    current = (current as Record<string, unknown>)[segment];
  }
  if (current === null || current === undefined) return "";
  return String(current);
}

export type WompiEventSignature = {
  properties: string[];
  checksum: string;
};

export type WompiWebhookEnvelope = {
  event: string;
  data: Record<string, unknown>;
  timestamp: number;
  signature: WompiEventSignature;
  environment?: string;
};

/** https://docs.wompi.co/docs/colombia/eventos/ */
export function wompiEventChecksum(input: {
  data: Record<string, unknown>;
  signature: WompiEventSignature;
  timestamp: number;
  eventsSecret: string;
}): string {
  let concatenated = "";
  for (const property of input.signature.properties) {
    concatenated += readPath(input.data, property);
  }
  concatenated += String(input.timestamp);
  concatenated += input.eventsSecret;
  return createHash("sha256").update(concatenated, "utf8").digest("hex");
}

export function verifyWompiEventChecksum(
  envelope: WompiWebhookEnvelope,
  eventsSecret: string,
  headerChecksum?: string | null,
): boolean {
  const expected = wompiEventChecksum({
    data: envelope.data,
    signature: envelope.signature,
    timestamp: envelope.timestamp,
    eventsSecret,
  });
  const candidates = [envelope.signature.checksum, headerChecksum].filter(
    (v): v is string => typeof v === "string" && v.length > 0,
  );
  return candidates.some((c) => timingSafeEqualHex(c, expected));
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}