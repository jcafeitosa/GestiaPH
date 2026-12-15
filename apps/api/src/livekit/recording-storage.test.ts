import { describe, expect, test } from "bun:test";
import { buildRecordingS3Upload, loadRecordingS3Config } from "./recording-storage.ts";

const FULL = {
  RECORDING_S3_ENDPOINT: "http://seaweedfs:8333",
  RECORDING_S3_BUCKET: "gestiaph-recordings",
  RECORDING_S3_ACCESS_KEY: "ak",
  RECORDING_S3_SECRET_KEY: "sk",
};

describe("loadRecordingS3Config", () => {
  test("returns null when no recording storage is set, so the route answers 503", () => {
    expect(loadRecordingS3Config({})).toBeNull();
  });

  test("reads the endpoint, bucket and keys, and defaults the region", () => {
    expect(loadRecordingS3Config(FULL)).toEqual({
      endpoint: "http://seaweedfs:8333",
      bucket: "gestiaph-recordings",
      region: "us-east-1",
      accessKey: "ak",
      secret: "sk",
    });
  });

  test("a partial setup throws instead of falling back to the egress local disk", () => {
    const { RECORDING_S3_SECRET_KEY: _omit, ...partial } = FULL;
    expect(() => loadRecordingS3Config(partial)).toThrow(/RECORDING_S3_/);
  });

  test("rejects a non-HTTP endpoint", () => {
    expect(() => loadRecordingS3Config({ ...FULL, RECORDING_S3_ENDPOINT: "seaweedfs:8333" })).toThrow(/RECORDING_S3_ENDPOINT/);
  });

  test("production requires an https endpoint (#453); plain http stays available for the local dev stack", () => {
    expect(() => loadRecordingS3Config(FULL, "production")).toThrow(/must use https in production/);
    expect(
      loadRecordingS3Config({ ...FULL, RECORDING_S3_ENDPOINT: "https://s3.example.test" }, "production")?.endpoint,
    ).toBe("https://s3.example.test");
    expect(loadRecordingS3Config(FULL, "development")?.endpoint).toBe("http://seaweedfs:8333");
  });
});

describe("buildRecordingS3Upload", () => {
  test("builds an S3Upload that the egress writes to, with path-style addressing", () => {
    const cfg = loadRecordingS3Config(FULL);
    if (!cfg) throw new Error("expected config");
    const upload = buildRecordingS3Upload(cfg);
    expect(upload.bucket).toBe("gestiaph-recordings");
    expect(upload.endpoint).toBe("http://seaweedfs:8333");
    expect(upload.forcePathStyle).toBe(true);
    expect(upload.accessKey).toBe("ak");
  });
});
