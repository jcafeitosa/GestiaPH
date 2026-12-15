// M42 agent identity: signed token round trip, refusal of tampered, expired and malformed tokens, and the secret rules
// of env.ts (production needs AI_AGENT_TOKEN_SECRET; the dev key needs the explicit flag). No database.
import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { mintAgentToken, verifyAgentToken, AGENT_TOKEN_TTL_SECONDS } from "./agent-token.ts";
import { resolveAiAgentTokenSecret } from "../../env.ts";

const SECRET = "test-secret-with-at-least-32-characters-x";
const principal = () => ({
  agent_id: randomUUID(),
  mandate_id: randomUUID(),
  coproperty_id: randomUUID(),
  management_company_id: randomUUID(),
});

describe("agent token: mint and verify", () => {
  test("a minted token verifies and returns the principal from its claims", () => {
    const p = principal();
    const token = mintAgentToken(p, { secret: SECRET });
    const verdict = verifyAgentToken(token, { secret: SECRET });
    expect(verdict).toEqual({
      ok: true,
      principal: { agent_id: p.agent_id, mandate_id: p.mandate_id, coproperty_id: p.coproperty_id },
      managementCompanyId: p.management_company_id,
    });
  });

  test("a token signed with another secret is refused as bad_signature", () => {
    const token = mintAgentToken(principal(), { secret: SECRET });
    expect(verifyAgentToken(token, { secret: "another-secret-with-at-least-32-characters" })).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  test("a payload edited after signing is refused (the coproperty cannot be swapped)", () => {
    const token = mintAgentToken(principal(), { secret: SECRET });
    const [payload, signature] = token.split(".") as [string, string];
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
    claims.coproperty_id = randomUUID();
    const forged = `${Buffer.from(JSON.stringify(claims)).toString("base64url")}.${signature}`;
    expect(verifyAgentToken(forged, { secret: SECRET })).toEqual({ ok: false, reason: "bad_signature" });
  });

  test("an expired token is refused", () => {
    const token = mintAgentToken(principal(), { secret: SECRET, nowMs: Date.now() - (AGENT_TOKEN_TTL_SECONDS + 60) * 1000 });
    expect(verifyAgentToken(token, { secret: SECRET })).toEqual({ ok: false, reason: "expired" });
  });

  test("malformed tokens are refused as malformed", () => {
    expect(verifyAgentToken("", { secret: SECRET })).toEqual({ ok: false, reason: "malformed" });
    expect(verifyAgentToken("one-part-only", { secret: SECRET })).toEqual({ ok: false, reason: "malformed" });
    expect(verifyAgentToken("a.b.c", { secret: SECRET })).toEqual({ ok: false, reason: "malformed" });
  });

  test("minting refuses a non-uuid principal and a non-positive ttl", () => {
    expect(() =>
      mintAgentToken({ ...principal(), agent_id: "not-a-uuid" }, { secret: SECRET }),
    ).toThrow();
    expect(() => mintAgentToken(principal(), { secret: SECRET, ttlSeconds: 0 })).toThrow();
  });
});

describe("agent token secret (env.ts)", () => {
  test("production refuses to run without AI_AGENT_TOKEN_SECRET", () => {
    expect(() => resolveAiAgentTokenSecret({}, false)).toThrow(/AI_AGENT_TOKEN_SECRET is required/);
  });

  test("production ignores the dev flag", () => {
    expect(() => resolveAiAgentTokenSecret({ AI_AGENT_TOKEN_ALLOW_DEV_KEY: "1" }, false)).toThrow(/is required/);
  });

  test("a secret shorter than 32 characters is refused", () => {
    expect(() => resolveAiAgentTokenSecret({ AI_AGENT_TOKEN_SECRET: "short" }, true)).toThrow(/at least 32/);
  });

  test("development uses the dev key only with the explicit flag", () => {
    expect(() => resolveAiAgentTokenSecret({}, true)).toThrow(/is required/);
    const dev = resolveAiAgentTokenSecret({ AI_AGENT_TOKEN_ALLOW_DEV_KEY: "1" }, true);
    expect(dev.length).toBeGreaterThanOrEqual(32);
  });

  test("a configured secret wins over the dev key", () => {
    expect(resolveAiAgentTokenSecret({ AI_AGENT_TOKEN_SECRET: SECRET, AI_AGENT_TOKEN_ALLOW_DEV_KEY: "1" }, true)).toBe(SECRET);
  });
});
