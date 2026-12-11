import { describe, expect, test } from "bun:test";
import {
  CSP_ARG_PREFIX,
  DENY_ALL_CSP,
  buildContentSecurityPolicy,
  readCspFromArgv,
  withContentSecurityPolicyHeader,
} from "./csp";

const PLATFORM = "https://app.gestiaph.example";

function parseDirectives(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length > 0) {
      map.set(tokens[0] as string, tokens.slice(1));
    }
  }
  return map;
}

describe("buildContentSecurityPolicy", () => {
  test("the platform origin is the only remote source", () => {
    const policy = buildContentSecurityPolicy(PLATFORM);
    const remote = policy.match(/https?:\/\/[^\s;]+/g) ?? [];
    expect(remote.length).toBeGreaterThan(0);
    for (const source of remote) {
      expect(source).toBe(PLATFORM);
    }
  });

  test("every fetch directive points at the platform origin or 'self'", () => {
    const directives = parseDirectives(buildContentSecurityPolicy(PLATFORM));
    for (const name of ["script-src", "style-src", "connect-src", "img-src", "font-src", "frame-src"]) {
      expect(directives.get(name)).toEqual([PLATFORM]);
    }
    expect(directives.get("default-src")).toEqual(["'self'"]);
  });

  test("never allows unsafe-eval or unsafe-inline", () => {
    const policy = buildContentSecurityPolicy(PLATFORM);
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).not.toContain("*");
  });

  test("loopback http is accepted for development", () => {
    const policy = buildContentSecurityPolicy("http://localhost:3000");
    expect(parseDirectives(policy).get("script-src")).toEqual(["http://localhost:3000"]);
  });

  test("an invalid platform origin fails closed", () => {
    for (const bad of [undefined, "", "not a url", "ftp://app.gestiaph.example", "http://evil.example", "https://u:p@app.gestiaph.example"]) {
      expect(buildContentSecurityPolicy(bad)).toBe(DENY_ALL_CSP);
    }
    expect(DENY_ALL_CSP).not.toContain("http");
    expect(DENY_ALL_CSP).toContain("default-src 'none'");
  });
});

describe("withContentSecurityPolicyHeader", () => {
  test("adds the policy when the response has no CSP", () => {
    const result = withContentSecurityPolicyHeader({ "X-Test": ["1"] }, "default-src 'none'");
    expect(result["Content-Security-Policy"]).toEqual(["default-src 'none'"]);
    expect(result["X-Test"]).toEqual(["1"]);
  });

  test("keeps an existing CSP and adds ours, so the stricter rule wins", () => {
    const result = withContentSecurityPolicyHeader(
      { "content-security-policy": ["default-src 'self'"] },
      "default-src 'none'",
    );
    expect(result["content-security-policy"]).toEqual(["default-src 'self'", "default-src 'none'"]);
    expect(result["Content-Security-Policy"]).toBeUndefined();
  });
});

describe("readCspFromArgv", () => {
  test("reads and decodes the policy passed by the main process", () => {
    const policy = buildContentSecurityPolicy(PLATFORM);
    const argv = ["electron", `${CSP_ARG_PREFIX}${encodeURIComponent(policy)}`];
    expect(readCspFromArgv(argv)).toBe(policy);
  });

  test("returns undefined when the argument is missing or malformed", () => {
    expect(readCspFromArgv(["electron"])).toBeUndefined();
    expect(readCspFromArgv([`${CSP_ARG_PREFIX}%E0%A4%A`])).toBeUndefined();
  });
});
