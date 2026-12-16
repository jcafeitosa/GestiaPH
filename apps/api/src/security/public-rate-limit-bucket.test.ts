import { describe, expect, test } from "bun:test";
import { RATE_LIMIT_BUCKETS, rateLimitBucketOf } from "./public-rate-limit.ts";

// #286: the quota lock is one of 1024 fixed buckets. These checks are pure, so they run without a database.
describe("public quota lock bucket", () => {
  test("every key maps into the fixed bucket range", () => {
    for (const key of ["", "ip:10.0.0.1", "vendor-bid:token:abc", "x".repeat(4096)]) {
      const bucket = rateLimitBucketOf(key);
      expect(Number.isInteger(bucket)).toBe(true);
      expect(bucket).toBeGreaterThanOrEqual(0);
      expect(bucket).toBeLessThan(RATE_LIMIT_BUCKETS);
    }
  });

  test("the same key always maps to the same bucket", () => {
    expect(rateLimitBucketOf("ip:10.0.0.1")).toBe(rateLimitBucketOf("ip:10.0.0.1"));
  });

  test("distinct keys spread over many buckets, not one", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) seen.add(rateLimitBucketOf(`ip:10.0.${i >> 8}.${i & 255}`));
    expect(seen.size).toBeGreaterThan(800); // ~879 expected for 2000 keys over 1024 buckets
  });
});
