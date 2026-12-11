import { describe, expect, test } from "bun:test";
import { buildOrganizationPermissions, isSubjectAllowed, type OrganizationPermissions } from "./permissions.ts";
import { AGENT_EVENTS, buildAgentSubject, UnsafeSubjectTokenError } from "./subjects.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";

describe("buildOrganizationPermissions", () => {
  test("allows only org.<organizationId>.agents.> for publish and subscribe", () => {
    const permissions = buildOrganizationPermissions(ORG_A);
    expect(permissions.defaultAction).toBe("deny");
    expect(permissions.publish.allow).toEqual([`org.${ORG_A}.agents.>`]);
    expect(permissions.subscribe.allow).toEqual([`org.${ORG_A}.agents.>`]);
  });

  test("descriptor is frozen so callers cannot widen it at runtime", () => {
    const permissions = buildOrganizationPermissions(ORG_A);
    expect(Object.isFrozen(permissions)).toBe(true);
    expect(Object.isFrozen(permissions.publish.allow)).toBe(true);
    expect(() => (permissions.publish.allow as string[]).push(">")).toThrow();
  });

  test("rejects wildcards, dots, spaces and empty ids", () => {
    for (const id of ["*", ">", "org.>", "*.agents.>", "a.b", "a b", "", " ", "a\nb"]) {
      expect(() => buildOrganizationPermissions(id)).toThrow(UnsafeSubjectTokenError);
    }
  });
});

describe("cross-organization isolation", () => {
  test("an organization's descriptor never grants another organization's subject", () => {
    const a = buildOrganizationPermissions(ORG_A);
    for (const event of AGENT_EVENTS) {
      const subjectB = buildAgentSubject(ORG_B, event);
      expect(isSubjectAllowed(a, "publish", subjectB)).toBe(false);
      expect(isSubjectAllowed(a, "subscribe", subjectB)).toBe(false);
    }
  });

  test("an organization's descriptor grants its own event subjects", () => {
    const a = buildOrganizationPermissions(ORG_A);
    for (const event of AGENT_EVENTS) {
      const subjectA = buildAgentSubject(ORG_A, event);
      expect(isSubjectAllowed(a, "publish", subjectA)).toBe(true);
      expect(isSubjectAllowed(a, "subscribe", subjectA)).toBe(true);
    }
  });

  test("a subscribe wildcard inside the org's own prefix is allowed", () => {
    const a = buildOrganizationPermissions(ORG_A);
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_A}.agents.>`)).toBe(true);
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_A}.agents.*`)).toBe(true);
  });

  test("a subscribe wildcard that spans organizations is denied", () => {
    const a = buildOrganizationPermissions(ORG_A);
    expect(isSubjectAllowed(a, "subscribe", "org.*.agents.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", "org.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", ">")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_B}.agents.>`)).toBe(false);
  });
});

describe("deny by default", () => {
  const a: OrganizationPermissions = buildOrganizationPermissions(ORG_A);

  test("denies every subject outside the org prefix, for both actions", () => {
    const outside = [
      "_INBOX.abc",
      "$JS.API.STREAM.INFO",
      "org",
      "org.",
      `org.${ORG_A}`,
      `org.${ORG_A}.agents`,
      `org.${ORG_A}agents.message.created`,
      `org.${ORG_A}.agentsX.message.created`,
      `org.${ORG_A}.other.message.created`,
      `org.${ORG_A}..message.created`,
      `xorg.${ORG_A}.agents.message.created`,
      `${ORG_A}.org.agents.message.created`,
      ">",
      "*",
      "*.*.*.*",
      "",
    ];
    for (const subject of outside) {
      expect(isSubjectAllowed(a, "publish", subject)).toBe(false);
      expect(isSubjectAllowed(a, "subscribe", subject)).toBe(false);
    }
  });

  test("publish never accepts a wildcard subject, even inside the prefix", () => {
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.>`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.*`)).toBe(false);
  });

  test("subscribe denies a wildcard in the organization position or a non-terminal '>'", () => {
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_A}.agents.>.x`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `org.*.agents.message.created`)).toBe(false);
  });
});
