// RF-179 (#451): edge media retention policy. Pure cutoff logic here; the Postgres purge
// itself is covered by retention-db.test.ts (needs TEST_DATABASE_URL).
import { describe, expect, test } from "bun:test";
import {
  EDGE_MEDIA_RETENTION_DAYS,
  EDGE_MEDIA_RETENTION_MAX_DAYS,
  EDGE_MEDIA_RETENTION_MIN_DAYS,
  edgeMediaRetentionCutoff,
  isPastEdgeMediaRetention,
} from "./retention.ts";

const NOW = new Date("2026-12-14T12:00:00.000Z");
const D = 24 * 60 * 60 * 1000;

describe("edge media retention policy", () => {
  test("the default retention is the spec M71 provisional 30 days, bounded 7 to 365 in the database", () => {
    expect(EDGE_MEDIA_RETENTION_DAYS).toBe(30);
    expect(EDGE_MEDIA_RETENTION_MIN_DAYS).toBeLessThan(EDGE_MEDIA_RETENTION_DAYS);
    expect(EDGE_MEDIA_RETENTION_MAX_DAYS).toBeGreaterThan(EDGE_MEDIA_RETENTION_DAYS);
  });

  test("cutoff is exactly retentionDays before now", () => {
    expect(edgeMediaRetentionCutoff(NOW).toISOString()).toBe(new Date(NOW.getTime() - 30 * D).toISOString());
    expect(edgeMediaRetentionCutoff(NOW, 7).toISOString()).toBe(new Date(NOW.getTime() - 7 * D).toISOString());
  });

  test("an event exactly at the cutoff is past retention; one millisecond newer is not", () => {
    const cutoff = edgeMediaRetentionCutoff(NOW);
    expect(isPastEdgeMediaRetention(cutoff, NOW)).toBe(true);
    expect(isPastEdgeMediaRetention(new Date(cutoff.getTime() + 1), NOW)).toBe(false);
    expect(isPastEdgeMediaRetention(new Date(NOW.getTime() - 365 * D), NOW)).toBe(true);
    expect(isPastEdgeMediaRetention(NOW, NOW)).toBe(false);
  });
});
