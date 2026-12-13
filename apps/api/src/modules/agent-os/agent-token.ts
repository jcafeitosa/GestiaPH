// Agent identity for M42 (ADR-019, ADR-021). The AgentPrincipal (agent_id, mandate_id, coproperty_id) comes from a
// short-lived token signed with HMAC-SHA256 and never from a request body. Format:
//   base64url(JSON payload) "." base64url(HMAC-SHA256(secret, base64url(JSON payload)))
// The payload also carries management_company_id, which the RLS context needs. mintAgentToken is for internal use
// and tests: the OpenBot runtime never reads Postgres and never mints tokens here.
import { createHmac, timingSafeEqual } from "node:crypto";
import { agentPrincipalSchema, type AgentPrincipal } from "@gestiaph/contracts/agent-os";
import { resolveAiAgentTokenSecret } from "../../env.ts";

export const AGENT_TOKEN_HEADER = "x-agent-token";
/** Default lifetime: 15 minutes. Short on purpose: a stolen token is useful only briefly. */
export const AGENT_TOKEN_TTL_SECONDS = 15 * 60;

export interface AgentTokenClaims extends AgentPrincipal {
  management_company_id: string;
  /** Unix seconds. */
  exp: number;
}

export type AgentTokenVerification =
  | { ok: true; principal: AgentPrincipal; managementCompanyId: string }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function sign(payloadSegment: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadSegment, "utf8").digest("base64url");
}

/** Mints a signed agent token. Internal use and tests only. */
export function mintAgentToken(
  input: AgentPrincipal & { management_company_id: string },
  options: { secret?: string; ttlSeconds?: number; nowMs?: number } = {},
): string {
  const principal = agentPrincipalSchema.parse({
    agent_id: input.agent_id,
    mandate_id: input.mandate_id,
    coproperty_id: input.coproperty_id,
  });
  const ttl = options.ttlSeconds ?? AGENT_TOKEN_TTL_SECONDS;
  if (!Number.isInteger(ttl) || ttl <= 0) throw new Error("mintAgentToken: ttlSeconds must be a positive integer");
  const now = Math.floor((options.nowMs ?? Date.now()) / 1000);
  const claims: AgentTokenClaims = {
    ...principal,
    management_company_id: input.management_company_id,
    exp: now + ttl,
  };
  const payload = b64url(JSON.stringify(claims));
  const secret = options.secret ?? resolveAiAgentTokenSecret();
  return `${payload}.${sign(payload, secret)}`;
}

/** Verifies the signature (constant time) and the expiry, then returns the principal. */
export function verifyAgentToken(
  token: string,
  options: { secret?: string; nowMs?: number } = {},
): AgentTokenVerification {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: "malformed" };
  const [payload, signature] = parts as [string, string];

  const secret = options.secret ?? resolveAiAgentTokenSecret();
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return { ok: false, reason: "bad_signature" };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  const claims = raw as Partial<AgentTokenClaims>;
  const principal = agentPrincipalSchema.safeParse({
    agent_id: claims.agent_id,
    mandate_id: claims.mandate_id,
    coproperty_id: claims.coproperty_id,
  });
  const companyOk = typeof claims.management_company_id === "string" && /^[0-9a-f-]{36}$/i.test(claims.management_company_id);
  if (!principal.success || !companyOk || typeof claims.exp !== "number") return { ok: false, reason: "malformed" };

  const now = Math.floor((options.nowMs ?? Date.now()) / 1000);
  if (claims.exp <= now) return { ok: false, reason: "expired" };

  return { ok: true, principal: principal.data, managementCompanyId: claims.management_company_id as string };
}
