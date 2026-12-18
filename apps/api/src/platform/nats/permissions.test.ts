import { describe, expect, test } from "bun:test";
import {
  AGENT_EVENTS,
  UnsafeSubjectTokenError,
  buildAgentSubject,
  buildOrganizationPermissions,
  isAgentEvent,
  isSubjectAllowed,
  organizationAccountName,
  organizationStreamName,
  provisionerUser,
  renderBrokerConfig,
  runtimeUser,
} from "./permissions.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";
const STREAM_A = `agents-${ORG_A}`;

describe("buildOrganizationPermissions", () => {
  test("descriptor is deny-by-default and lists only org-scoped literal patterns", () => {
    const p = buildOrganizationPermissions(ORG_A);
    expect(p.defaultAction).toBe("deny");
    expect(p.streamName).toBe(STREAM_A);
    expect(p.subscribe.allow).toEqual([`_INBOX.${ORG_A}.>`]);
    expect(p.publish.allow).toEqual([
      ...AGENT_EVENTS.map((event) => `org.${ORG_A}.agents.${event}`),
      `_INBOX.${ORG_A}.>`,
      `$JS.API.STREAM.INFO.${STREAM_A}`,
    ]);
  });

  test("no runtime allow pattern is account-wide", () => {
    const p = buildOrganizationPermissions(ORG_A, ["platform"]);
    const all = [...p.publish.allow, ...p.subscribe.allow];
    for (const pattern of all) {
      expect(["$JS.API.>", ">", "_INBOX.>", "*", "org.>", "$JS.>", "$JS.API.*"]).not.toContain(pattern);
      expect(pattern.startsWith("$JS.API.>")).toBe(false);
    }
  });

  test("rejects wildcards, dots, spaces and empty ids", () => {
    for (const id of ["*", ">", "org.>", "*.agents.>", "a.b", "a b", "", " ", "a\nb"]) {
      expect(() => buildOrganizationPermissions(id)).toThrow(UnsafeSubjectTokenError);
      expect(() => organizationStreamName(id)).toThrow(UnsafeSubjectTokenError);
      expect(() => organizationAccountName(id)).toThrow(UnsafeSubjectTokenError);
    }
  });

  test("consumer grants are literal INFO, NEXT and ACK subjects", () => {
    const p = buildOrganizationPermissions(ORG_A, ["platform"]);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.platform`)).toBe(true);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.platform`)).toBe(true);
    expect(isSubjectAllowed(p, "publish", `$JS.ACK.${STREAM_A}.platform.1.1.1.1797136329665581465.0`)).toBe(true);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.desktop`)).toBe(false);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.*`)).toBe(false);
  });

  test("another organization's descriptor grants nothing here", () => {
    const b = buildOrganizationPermissions(ORG_B, ["platform"]);
    for (const event of AGENT_EVENTS) {
      expect(isSubjectAllowed(b, "publish", buildAgentSubject(ORG_A, event))).toBe(false);
      expect(isSubjectAllowed(b, "subscribe", buildAgentSubject(ORG_A, event))).toBe(false);
    }
    expect(isSubjectAllowed(b, "subscribe", `_INBOX.${ORG_A}.>`)).toBe(false);
  });

  test("event list matches the runtime adapter contract", () => {
    expect([...AGENT_EVENTS]).toEqual([
      "session.started",
      "session.finished",
      "message.created",
      "tool.requested",
      "tool.completed",
    ]);
    expect(isAgentEvent("session.started")).toBe(true);
    expect(isAgentEvent("session.destroyed")).toBe(false);
  });
});

describe("renderBrokerConfig", () => {
  const config = renderBrokerConfig([
    { organizationId: ORG_A, consumers: ["platform"], runtimePassword: "runtime-a-secret", provisionerPassword: "provisioner-a-secret" },
    { organizationId: ORG_B, consumers: ["platform"], runtimePassword: "runtime-b-secret", provisionerPassword: "provisioner-b-secret" },
  ]);

  test("renders one account per organization with both users", () => {
    expect(config).toContain(`"${organizationAccountName(ORG_A)}"`);
    expect(config).toContain(`"${organizationAccountName(ORG_B)}"`);
    expect(config).toContain(`user: "${runtimeUser(ORG_A)}"`);
    expect(config).toContain(`user: "${runtimeUser(ORG_B)}"`);
    expect(config).toContain(`user: "${provisionerUser(ORG_A)}"`);
    expect(config).toContain(`user: "${provisionerUser(ORG_B)}"`);
    expect(config).toContain("store_dir");
  });

  test("runtime user gets the literal descriptor grants only", () => {
    expect(config).toContain(`"org.${ORG_A}.agents.session.started"`);
    expect(config).toContain(`"$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.platform"`);
    expect(config).toContain(`"$JS.ACK.${STREAM_A}.platform.>"`);
    expect(config).toContain(`"_INBOX.${ORG_A}.>"`);
  });

  test("the $JS.API.> wildcard appears exactly once per organization, for the provisioner", () => {
    const occurrences = config.split('"$JS.API.>"').length - 1;
    expect(occurrences).toBe(2);
  });

  test("global account is deny-all for unauthenticated clients", () => {
    expect(config).not.toContain("$G");
    expect(config).toContain('pub: { deny: [">"] }');
    expect(config).toContain('sub: { deny: [">"] }');
    expect(config).toContain('no_auth_user: "noauth"');
  });

  test("each organization's account block carries only its own secrets and subjects", () => {
    const blockA = config.split(`"${organizationAccountName(ORG_A)}"`)[1]?.split(`"${organizationAccountName(ORG_B)}"`)[0] ?? "";
    expect(blockA).toContain("runtime-a-secret");
    expect(blockA).not.toContain("runtime-b-secret");
    expect(blockA).not.toContain(`org.${ORG_B}.agents.`);
  });

  test("rejects duplicate organizations and unsafe ids or passwords", () => {
    const base = { organizationId: ORG_A, runtimePassword: "x-secret", provisionerPassword: "y-secret" };
    expect(() => renderBrokerConfig([base, base])).toThrow("duplicate organizationId");
    expect(() => renderBrokerConfig([{ ...base, organizationId: "a.b" }])).toThrow(UnsafeSubjectTokenError);
    expect(() => renderBrokerConfig([{ ...base, runtimePassword: "" }])).toThrow("runtimePassword");
    expect(() => renderBrokerConfig([{ ...base, provisionerPassword: 'bad"quote' }])).toThrow("provisionerPassword");
    expect(() => renderBrokerConfig([{ ...base, runtimePassword: "bad\nnewline" }])).toThrow("runtimePassword");
  });
});
