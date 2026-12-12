import { describe, expect, test } from "bun:test";
import {
  accessLogLine,
  metricsAuthorized,
  requestIdFrom,
  assignRequestId,
  requestIdOf,
  routeLabel,
  toPrometheusText,
} from "./http.ts";
import { RedMetrics } from "./red-metrics.ts";

describe("accessLogLine (PLAT-20/22)", () => {
  const fields = {
    method: "GET",
    route: "/v1/platform/coproperties/:id",
    status: 200,
    durationMs: 12.34,
    requestId: "3f2a9c1e-0000-4000-8000-000000000001",
  };

  test("emits the fixed fields as one JSON line", () => {
    const line = JSON.parse(accessLogLine(fields, new Date("2026-12-11T00:00:00.000Z")));
    expect(line).toEqual({
      ts: "2026-12-11T00:00:00.000Z",
      level: "info",
      msg: "http_request",
      method: "GET",
      route: "/v1/platform/coproperties/:id",
      status: 200,
      duration_ms: 12.3,
      request_id: "3f2a9c1e-0000-4000-8000-000000000001",
    });
  });

  test("a 5xx is logged at error level", () => {
    expect(JSON.parse(accessLogLine({ ...fields, status: 503 })).level).toBe("error");
  });

  test("an unknown method is replaced, so arbitrary verbs never reach the log", () => {
    expect(JSON.parse(accessLogLine({ ...fields, method: "PROPFIND" })).method).toBe("OTHER");
  });

  test("no query string, IP, email or token can appear in the line", () => {
    const line = accessLogLine({ ...fields, route: "/v1/x/:id", requestId: "req-with-email-a@b.co" });
    expect(line).not.toContain("@");
    expect(line).not.toContain("password");
  });
});

describe("routeLabel", () => {
  test("uses the template for matched routes", () => {
    expect(routeLabel("/v1/platform/coproperties/:id", 200)).toBe("/v1/platform/coproperties/:id");
  });

  test("404 and paths that look like personal data are not used as labels", () => {
    expect(routeLabel("/v1/usuarios/ana@example.com", 404)).toBe("(unmatched)");
    expect(routeLabel("/v1/usuarios/ana@example.com", 200)).toBe("(unmatched)");
    expect(routeLabel(undefined, 500)).toBe("(unmatched)");
  });
});

describe("toPrometheusText", () => {
  test("exposes counters per route template and escapes label values", () => {
    const red = new RedMetrics();
    red.record('/v1/a"b', 200, 10);
    red.record("/v1/a\"b", 503, 30);
    const text = toPrometheusText(red.snapshot());
    expect(text).toContain('gestiaph_http_requests_total{route="/v1/a\\"b"} 2');
    expect(text).toContain('gestiaph_http_errors_total{route="/v1/a\\"b"} 1');
    expect(text).toContain('gestiaph_http_request_duration_ms_sum{route="/v1/a\\"b"} 40');
    expect(text).toContain('gestiaph_http_request_duration_ms_max{route="/v1/a\\"b"} 30');
    expect(text.endsWith("\n")).toBe(true);
  });

  test("escapes backslashes and newlines in label values", () => {
    const red = new RedMetrics();
    red.record("/v1/a\\b\nc", 200, 1);
    const text = toPrometheusText(red.snapshot());
    expect(text).toContain('gestiaph_http_requests_total{route="/v1/a\\\\b\\nc"} 1');
  });
});

describe("metricsAuthorized", () => {
  test("no token configured means no access, even with a header", () => {
    expect(metricsAuthorized("Bearer anything", undefined)).toBe(false);
    expect(metricsAuthorized("Bearer ", undefined)).toBe(false);
  });

  test("wrong, missing or malformed credentials are refused", () => {
    expect(metricsAuthorized(null, "t0k3n-0123456789-abcdefghijklmnopq")).toBe(false);
    expect(metricsAuthorized("Bearer wrong", "t0k3n-0123456789-abcdefghijklmnopq")).toBe(false);
    expect(metricsAuthorized("t0k3n-0123456789-abcdefghijklmnopq", "t0k3n-0123456789-abcdefghijklmnopq")).toBe(false);
    expect(metricsAuthorized("Bearer t0k3n-0123456789-abcdefghijklmnopq-x", "t0k3n-0123456789-abcdefghijklmnopq")).toBe(false);
  });

  test("a token shorter than the minimum is refused even when it matches", () => {
    expect(metricsAuthorized("Bearer short", "short")).toBe(false);
  });

  test("the right bearer token is accepted", () => {
    expect(metricsAuthorized("Bearer t0k3n-0123456789-abcdefghijklmnopq", "t0k3n-0123456789-abcdefghijklmnopq")).toBe(true);
  });
});

describe("requestIdFrom", () => {
  test("keeps a short plain client id and replaces anything else", () => {
    expect(requestIdFrom("abc-12345")).toBe("abc-12345");
    expect(requestIdFrom("ana@example.com")).not.toContain("@");
    expect(requestIdFrom("x".repeat(200))).not.toBe("x".repeat(200));
    expect(requestIdFrom(null)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe("assignRequestId", () => {
  test("the id is assigned once per request and requestIdOf returns that same id", () => {
    const req = new Request("http://localhost/x");
    const id = assignRequestId(req);
    expect(requestIdOf(req)).toBe(id);
    expect(requestIdOf(req)).toBe(id);
    expect(assignRequestId(new Request("http://localhost/x"))).not.toBe(id);
  });

  test("a plain client id is kept", () => {
    const req = new Request("http://localhost/x", { headers: { "x-request-id": "client-req-12345" } });
    expect(assignRequestId(req)).toBe("client-req-12345");
  });
});
