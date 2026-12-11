// M34-1 checkpoint sink: AUDIT_CHECKPOINT_URL accepts only a public https URL (SSRF guard, CISO and CTO condition).
import { describe, expect, test } from "bun:test";
import { assertSafeCheckpointUrl, httpCheckpointSink } from "./audit-log.ts";

describe("M34-1 checkpoint sink URL", () => {
  test("accepts a public https URL", () => {
    expect(assertSafeCheckpointUrl("https://checkpoints.example.com/v1/heads").hostname).toBe("checkpoints.example.com");
    expect(() => httpCheckpointSink("https://checkpoints.example.com/v1/heads")).not.toThrow();
  });

  test("refuses http, credentials and non-default ports", () => {
    expect(() => assertSafeCheckpointUrl("http://checkpoints.example.com/")).toThrow(/audit_checkpoint_sink_insecure/);
    expect(() => assertSafeCheckpointUrl("https://user:pw@checkpoints.example.com/")).toThrow(/audit_checkpoint_sink_unsafe/);
    expect(() => assertSafeCheckpointUrl("https://checkpoints.example.com:8443/")).toThrow(/audit_checkpoint_sink_unsafe/);
    expect(() => assertSafeCheckpointUrl("not a url")).toThrow(/audit_checkpoint_sink_insecure/);
  });

  test("refuses loopback, private, link-local, CGNAT, metadata and reserved IPv4 literals", () => {
    for (const host of [
      "127.0.0.1", "10.1.2.3", "172.16.0.5", "172.31.255.1", "192.168.1.1", "169.254.169.254",
      "100.64.0.1", "0.0.0.0", "198.18.0.9", "224.0.0.1",
    ]) {
      expect(() => assertSafeCheckpointUrl(`https://${host}/cp`)).toThrow(/audit_checkpoint_sink_unsafe/);
    }
  });

  test("refuses IPv6 loopback, unique-local, link-local and mapped IPv4", () => {
    for (const host of ["[::1]", "[::]", "[fc00::1]", "[fd12:3456::1]", "[fe80::1]", "[::ffff:127.0.0.1]"]) {
      expect(() => assertSafeCheckpointUrl(`https://${host}/cp`)).toThrow(/audit_checkpoint_sink_unsafe/);
    }
  });

  test("refuses single-label and internal names", () => {
    for (const host of ["localhost", "sre-box", "api.internal", "printer.local", "db.svc", "metadata.google.internal", "box.lan"]) {
      expect(() => assertSafeCheckpointUrl(`https://${host}/cp`)).toThrow(/audit_checkpoint_sink_unsafe/);
    }
  });

  test("the sink never calls fetch for an unsafe URL", () => {
    let called = false;
    const fetchSpy = (async () => {
      called = true;
      return new Response("ok");
    }) as unknown as typeof fetch;
    expect(() => httpCheckpointSink("https://169.254.169.254/latest", fetchSpy)).toThrow(/audit_checkpoint_sink_unsafe/);
    expect(called).toBe(false);
  });
});
