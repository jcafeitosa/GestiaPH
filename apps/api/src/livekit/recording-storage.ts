// Recording storage: the egress writes each file to S3-compatible storage (SeaweedFS in dev, ADR-028 addendum).
// Without an explicit S3Upload the egress writes to its own local disk, so the output always names the bucket.
import { S3Upload } from "livekit-server-sdk";
import { env as runtimeEnv } from "../env.ts";

export type RecordingS3Config = {
  endpoint: string;
  bucket: string;
  region: string;
  accessKey: string;
  secret: string;
};

export type RecordingS3Source = Partial<
  Record<
    "RECORDING_S3_ENDPOINT" | "RECORDING_S3_BUCKET" | "RECORDING_S3_REGION" | "RECORDING_S3_ACCESS_KEY" | "RECORDING_S3_SECRET_KEY",
    string | undefined
  >
>;

const REQUIRED = [
  "RECORDING_S3_ENDPOINT",
  "RECORDING_S3_BUCKET",
  "RECORDING_S3_ACCESS_KEY",
  "RECORDING_S3_SECRET_KEY",
] as const;

/**
 * Returns null when no recording storage is set (the start route then answers 503). A partial setup throws: a
 * recording must never fall back to the egress local disk.
 *
 * Transport (#453): in production the endpoint must be https — recording credentials and content never cross the
 * network in cleartext. Plain http stays available outside production for the local SeaweedFS dev stack
 * (loopback/internal network only). `nodeEnv` is injectable so tests can pin the production rule without process env.
 */
export function loadRecordingS3Config(
  source: RecordingS3Source,
  nodeEnv: string = runtimeEnv.NODE_ENV,
): RecordingS3Config | null {
  const values = {
    endpoint: source.RECORDING_S3_ENDPOINT?.trim(),
    bucket: source.RECORDING_S3_BUCKET?.trim(),
    region: source.RECORDING_S3_REGION?.trim() || "us-east-1",
    accessKey: source.RECORDING_S3_ACCESS_KEY?.trim(),
    secret: source.RECORDING_S3_SECRET_KEY?.trim(),
  };
  const set = REQUIRED.filter((k) => !source[k]?.trim());
  if (set.length === REQUIRED.length) return null;
  if (set.length > 0) throw new Error(`recording storage needs ${REQUIRED.join(", ")} set together`);
  const endpoint = values.endpoint ?? "";
  if (!/^https?:\/\//.test(endpoint)) throw new Error("RECORDING_S3_ENDPOINT must be an http(s) URL");
  if (nodeEnv === "production" && !endpoint.startsWith("https://")) {
    throw new Error("RECORDING_S3_ENDPOINT must use https in production");
  }
  return values as RecordingS3Config;
}

/** S3Upload for an EncodedFileOutput. Path-style addressing, which SeaweedFS and most self-hosted S3 need. */
export function buildRecordingS3Upload(cfg: RecordingS3Config): S3Upload {
  return new S3Upload({
    accessKey: cfg.accessKey,
    secret: cfg.secret,
    region: cfg.region,
    endpoint: cfg.endpoint,
    bucket: cfg.bucket,
    forcePathStyle: true,
  });
}
