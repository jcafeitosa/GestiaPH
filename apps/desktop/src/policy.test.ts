import { describe, expect, test } from "bun:test";
import { checkNavigation, isPlatformOrigin, parseAllowedWebUrl } from "./policy";

const allowed = parseAllowedWebUrl("https://app.gestiaph.example");

describe("checkNavigation", () => {
  test("allows the configured origin", () => {
    expect(checkNavigation("https://app.gestiaph.example/", allowed)).toEqual({ allowed: true });
  });

  test("allows paths and queries under the configured origin", () => {
    expect(checkNavigation("https://app.gestiaph.example/residente/pqrs?x=1", allowed)).toEqual({
      allowed: true,
    });
  });

  test("denies http when the configured origin is https", () => {
    expect(checkNavigation("http://app.gestiaph.example/", allowed)).toEqual({
      allowed: false,
      reason: "origin_mismatch",
    });
  });

  test("denies subdomain tricks", () => {
    const tricks = [
      "https://app.gestiaph.example.evil.test/",
      "https://app.gestiaph.example.attacker.test/",
      "https://evil.test/app.gestiaph.example",
      "https://evil.test/?next=https://app.gestiaph.example/",
      "https://gestiaph.example/",
      "https://evil-app.gestiaph.example/",
    ];
    for (const url of tricks) {
      expect(checkNavigation(url, allowed)).toEqual({ allowed: false, reason: "origin_mismatch" });
    }
  });

  test("denies userinfo in any URL, including the allowed host as username", () => {
    expect(checkNavigation("https://app.gestiaph.example@evil.test/", allowed)).toEqual({
      allowed: false,
      reason: "credentials_in_url",
    });
    expect(checkNavigation("https://user:secret@app.gestiaph.example/", allowed)).toEqual({
      allowed: false,
      reason: "credentials_in_url",
    });
  });

  test("denies a different port on the same host", () => {
    expect(checkNavigation("https://app.gestiaph.example:8443/", allowed)).toEqual({
      allowed: false,
      reason: "origin_mismatch",
    });
  });

  test("denies javascript:, file:, data:, about: and blob: URLs", () => {
    const schemes = [
      "javascript:alert(1)",
      "file:///etc/passwd",
      "data:text/html,<script>alert(1)</script>",
      "about:blank",
      "blob:https://app.gestiaph.example/uuid",
    ];
    for (const url of schemes) {
      const decision = checkNavigation(url, allowed);
      expect(decision.allowed).toBe(false);
    }
    expect(checkNavigation("javascript:alert(1)", allowed)).toEqual({
      allowed: false,
      reason: "unsupported_scheme",
    });
    expect(checkNavigation("file:///etc/passwd", allowed)).toEqual({
      allowed: false,
      reason: "unsupported_scheme",
    });
  });

  test("denies malformed URLs", () => {
    expect(checkNavigation("not a url", allowed)).toEqual({ allowed: false, reason: "invalid_url" });
    expect(checkNavigation("", allowed)).toEqual({ allowed: false, reason: "invalid_url" });
  });

  test("allows http on loopback when the configured origin is loopback", () => {
    const local = parseAllowedWebUrl("http://localhost:3000");
    expect(checkNavigation("http://localhost:3000/login", local)).toEqual({ allowed: true });
    expect(checkNavigation("http://localhost:4000/login", local)).toEqual({
      allowed: false,
      reason: "origin_mismatch",
    });
  });
});

describe("IPv6 and loopback hosts", () => {
  const ipv6 = parseAllowedWebUrl("http://[::1]:5173");

  test("allows the exact IPv6 literal origin", () => {
    expect(checkNavigation("http://[::1]:5173/entrar", ipv6)).toEqual({ allowed: true });
    expect(isPlatformOrigin("http://[::1]:5173/assets/app.js", ipv6)).toBe(true);
  });

  test("denies another port, another IPv6 literal, and the IPv4 loopback alias", () => {
    expect(checkNavigation("http://[::1]:5174/", ipv6)).toEqual({ allowed: false, reason: "origin_mismatch" });
    expect(checkNavigation("http://[::2]:5173/", ipv6)).toEqual({ allowed: false, reason: "origin_mismatch" });
    expect(checkNavigation("http://127.0.0.1:5173/", ipv6)).toEqual({ allowed: false, reason: "origin_mismatch" });
    expect(checkNavigation("http://localhost:5173/", ipv6)).toEqual({ allowed: false, reason: "origin_mismatch" });
    expect(isPlatformOrigin("http://127.0.0.1:5173/", ipv6)).toBe(false);
  });

  test("denies a loopback URL when the platform is https", () => {
    const https = parseAllowedWebUrl("https://app.gestiaph.example");
    expect(checkNavigation("http://[::1]:5173/", https)).toEqual({ allowed: false, reason: "origin_mismatch" });
    expect(checkNavigation("http://localhost:5173/", https)).toEqual({ allowed: false, reason: "origin_mismatch" });
  });

  test("isPlatformOrigin returns false for malformed response URLs", () => {
    expect(isPlatformOrigin("not a url", ipv6)).toBe(false);
  });
});

describe("parseAllowedWebUrl", () => {
  test("accepts https and loopback http", () => {
    expect(parseAllowedWebUrl("https://app.gestiaph.example/").origin).toBe(
      "https://app.gestiaph.example",
    );
    expect(parseAllowedWebUrl("http://127.0.0.1:3000").origin).toBe("http://127.0.0.1:3000");
  });

  test("rejects a missing or blank value", () => {
    expect(() => parseAllowedWebUrl(undefined)).toThrow("GESTIAPH_WEB_URL is not set");
    expect(() => parseAllowedWebUrl("   ")).toThrow("GESTIAPH_WEB_URL is not set");
  });

  test("rejects invalid URLs and non-http schemes", () => {
    expect(() => parseAllowedWebUrl("app.gestiaph.example")).toThrow("not a valid absolute URL");
    expect(() => parseAllowedWebUrl("file:///tmp/index.html")).toThrow("must use http or https");
    expect(() => parseAllowedWebUrl("ftp://app.gestiaph.example")).toThrow("must use http or https");
  });

  test("rejects http outside loopback and credentials in the configured URL", () => {
    expect(() => parseAllowedWebUrl("http://app.gestiaph.example")).toThrow(
      "must use https outside loopback",
    );
    expect(() => parseAllowedWebUrl("https://user:pw@app.gestiaph.example")).toThrow(
      "must not contain credentials",
    );
  });
});
