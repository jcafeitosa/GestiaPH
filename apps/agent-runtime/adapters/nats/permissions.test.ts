import { describe, expect, test } from "bun:test";
import {
  buildOrganizationPermissions,
  isSubjectAllowed,
  organizationStreamName,
  type OrganizationPermissions,
} from "./permissions.ts";
import { AGENT_EVENTS, buildAgentSubject, UnsafeSubjectTokenError } from "./subjects.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";
const STREAM_A = `agents-${ORG_A}`;
const STREAM_B = `agents-${ORG_B}`;

describe("buildOrganizationPermissions", () => {
  test("descriptor is deny-by-default and lists only org-scoped allow patterns", () => {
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

  test("no allow pattern is account-wide", () => {
    const p = buildOrganizationPermissions(ORG_A);
    const all = [...p.publish.allow, ...p.subscribe.allow];
    for (const pattern of all) {
      expect(["$JS.API.>", ">", "_INBOX.>", "*", "org.>", "$JS.>", "$JS.API.*"]).not.toContain(pattern);
      expect(pattern.startsWith("$JS.API.>")).toBe(false);
    }
  });

  test("descriptor is frozen so callers cannot widen it at runtime", () => {
    const p = buildOrganizationPermissions(ORG_A);
    expect(Object.isFrozen(p)).toBe(true);
    expect(Object.isFrozen(p.publish.allow)).toBe(true);
    expect(() => (p.publish.allow as string[]).push("$JS.API.>")).toThrow();
  });

  test("rejects wildcards, dots, spaces and empty ids", () => {
    for (const id of ["*", ">", "org.>", "*.agents.>", "a.b", "a b", "", " ", "a\nb"]) {
      expect(() => buildOrganizationPermissions(id)).toThrow(UnsafeSubjectTokenError);
      expect(() => organizationStreamName(id)).toThrow(UnsafeSubjectTokenError);
    }
  });
});

describe("consumer INFO grant", () => {
  test("default descriptor grants no consumer INFO subject", () => {
    const p = buildOrganizationPermissions(ORG_A);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.platform`)).toBe(false);
  });

  test("grants exactly the listed consumer as a literal subject", () => {
    const p = buildOrganizationPermissions(ORG_A, ["platform"]);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.platform`)).toBe(true);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.desktop`)).toBe(false);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.*`)).toBe(false);
    expect(isSubjectAllowed(p, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.platform.x`)).toBe(false);
    expect(p.publish.allow).toContain(`$JS.API.CONSUMER.INFO.${STREAM_A}.platform`);
    expect(p.publish.allow).not.toContain("$JS.API.CONSUMER.INFO.>");
  });

  test("another account's descriptor does not grant this account's consumer INFO", () => {
    const b = buildOrganizationPermissions(ORG_B, ["platform"]);
    expect(isSubjectAllowed(b, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.platform`)).toBe(false);
    expect(isSubjectAllowed(b, "publish", `$JS.API.CONSUMER.INFO.${STREAM_B}.platform`)).toBe(true);
  });

  test("unsafe consumer names are rejected before any grant is built", () => {
    for (const consumer of ["*", ">", "a.b", "a b", "", "a\nb"]) {
      expect(() => buildOrganizationPermissions(ORG_A, [consumer])).toThrow(UnsafeSubjectTokenError);
    }
  });
});

describe("cross-organization isolation", () => {
  const a: OrganizationPermissions = buildOrganizationPermissions(ORG_A);

  test("an org's descriptor never grants another org's event subjects", () => {
    for (const event of AGENT_EVENTS) {
      const subjectB = buildAgentSubject(ORG_B, event);
      expect(isSubjectAllowed(a, "publish", subjectB)).toBe(false);
      expect(isSubjectAllowed(a, "subscribe", subjectB)).toBe(false);
    }
  });

  test("an org may publish its own event subjects but not subscribe to them", () => {
    for (const event of AGENT_EVENTS) {
      const subjectA = buildAgentSubject(ORG_A, event);
      expect(isSubjectAllowed(a, "publish", subjectA)).toBe(true);
      expect(isSubjectAllowed(a, "subscribe", subjectA)).toBe(false);
    }
  });

  test("event subjects are granted literally, never as a wildcard", () => {
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.>`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.*`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_A}.agents.>`)).toBe(false);
  });

  test("subscribe wildcards that span organizations are denied", () => {
    expect(isSubjectAllowed(a, "subscribe", "org.*.agents.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", "org.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", ">")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_B}.agents.>`)).toBe(false);
  });

  test("an org cannot publish to or subscribe to another org's inbox", () => {
    expect(isSubjectAllowed(a, "publish", `_INBOX.${ORG_B}.reply1`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `_INBOX.${ORG_B}.>`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `_INBOX.${ORG_B}.*`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", "_INBOX.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", "_INBOX.*.>")).toBe(false);
  });

  test("an org can use its own inbox for request-reply", () => {
    expect(isSubjectAllowed(a, "publish", `_INBOX.${ORG_A}.reply1`)).toBe(true);
    expect(isSubjectAllowed(a, "subscribe", `_INBOX.${ORG_A}.>`)).toBe(true);
  });

  test("an org cannot reach another org's JetStream stream", () => {
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.INFO.${STREAM_B}`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.CREATE.${STREAM_B}.c1`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_B}.c1`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.ACK.${STREAM_B}.c1.1.2.3.4.5`)).toBe(false);
  });
});

describe("JetStream: no account-wide API, org-scoped subjects allowed", () => {
  const a = buildOrganizationPermissions(ORG_A);

  test("the account-wide JetStream API wildcard is denied for publish and subscribe", () => {
    expect(isSubjectAllowed(a, "publish", "$JS.API.>")).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", "$JS.API.>")).toBe(false);
    expect(isSubjectAllowed(a, "publish", "$JS.API.STREAM.NAMES")).toBe(false);
    expect(isSubjectAllowed(a, "publish", "$JS.API.INFO")).toBe(false);
    expect(isSubjectAllowed(a, "publish", "$JS.API.STREAM.INFO.*")).toBe(false);
  });

  test("stream create, delete and purge are not granted to the org", () => {
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.CREATE.${STREAM_A}`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.DELETE.${STREAM_A}`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.PURGE.${STREAM_A}`)).toBe(false);
  });

  test("org-scoped stream info is allowed; consumer create is not", () => {
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.INFO.${STREAM_A}`)).toBe(true);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.CREATE.${STREAM_A}`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.CREATE.${STREAM_A}.c1`)).toBe(false);
  });

  test("NEXT and ACK are granted only for a declared consumer, literally", () => {
    const withC1 = buildOrganizationPermissions(ORG_A, ["c1"]);
    expect(isSubjectAllowed(withC1, "publish", `$JS.API.CONSUMER.INFO.${STREAM_A}.c1`)).toBe(true);
    expect(isSubjectAllowed(withC1, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.c1`)).toBe(true);
    expect(isSubjectAllowed(withC1, "publish", `$JS.ACK.${STREAM_A}.c1.1.2.3.4.5`)).toBe(true);
    expect(isSubjectAllowed(withC1, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.c2`)).toBe(false);
    expect(isSubjectAllowed(withC1, "publish", `$JS.ACK.${STREAM_A}.c2.1.2.3.4.5`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.MSG.NEXT.${STREAM_A}.c1`)).toBe(false);
  });

  test("JetStream subjects are publish-only: a subscription to them is denied", () => {
    expect(isSubjectAllowed(a, "subscribe", `$JS.API.STREAM.INFO.${STREAM_A}`)).toBe(false);
    expect(isSubjectAllowed(a, "subscribe", `$JS.ACK.${STREAM_A}.>`)).toBe(false);
  });

  test("JetStream allow patterns do not extend past the expected shape", () => {
    expect(isSubjectAllowed(a, "publish", `$JS.API.STREAM.INFO.${STREAM_A}.extra`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `$JS.API.CONSUMER.CREATE.${STREAM_A}.c1.extra`)).toBe(false);
  });
});

describe("deny by default", () => {
  const a = buildOrganizationPermissions(ORG_A);

  test("denies every subject outside the allowed families, for both actions", () => {
    const outside = [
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
      `_INBOX`,
      `_INBOX.${ORG_A}`,
      "$JS",
      "$JS.API",
      "$SYS.ACCOUNT.x",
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

  test("publish never accepts a wildcard subject, even inside an allowed prefix", () => {
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.>`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `org.${ORG_A}.agents.*`)).toBe(false);
    expect(isSubjectAllowed(a, "publish", `_INBOX.${ORG_A}.>`)).toBe(false);
  });

  test("subscribe denies a non-terminal '>'", () => {
    expect(isSubjectAllowed(a, "subscribe", `org.${ORG_A}.agents.>.x`)).toBe(false);
  });
});
