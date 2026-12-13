import { describe, expect, test } from "bun:test";
import {
  AGENT_EVENTS,
  buildAgentSubject,
  UnknownAgentEventError,
  UnsafeSubjectTokenError,
} from "./subjects.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";

describe("buildAgentSubject", () => {
  test("builds org.<organizationId>.agents.<event>", () => {
    expect(buildAgentSubject(ORG_A, "message.created")).toBe(`org.${ORG_A}.agents.message.created`);
    expect(buildAgentSubject("org_1", "session.started")).toBe("org.org_1.agents.session.started");
  });

  test("every allowed event produces a subject with the org prefix", () => {
    for (const event of AGENT_EVENTS) {
      expect(buildAgentSubject(ORG_A, event).startsWith(`org.${ORG_A}.agents.`)).toBe(true);
    }
  });

  test("rejects unknown events", () => {
    expect(() => buildAgentSubject(ORG_A, "tool.*" as never)).toThrow(UnknownAgentEventError);
    expect(() => buildAgentSubject(ORG_A, ">" as never)).toThrow(UnknownAgentEventError);
    expect(() => buildAgentSubject(ORG_A, "" as never)).toThrow(UnknownAgentEventError);
  });

  test("rejects organization ids containing dots", () => {
    expect(() => buildAgentSubject("a.b", "message.created")).toThrow(UnsafeSubjectTokenError);
    // An id that tries to smuggle a different organization into the subject.
    expect(() => buildAgentSubject(`${ORG_A}.agents.${ORG_B}`, "message.created")).toThrow(
      UnsafeSubjectTokenError,
    );
  });

  test("rejects wildcard organization ids", () => {
    for (const id of ["*", ">", "org.*", "org.>", "*.agents.*", "a*", "a>"]) {
      expect(() => buildAgentSubject(id, "message.created")).toThrow(UnsafeSubjectTokenError);
    }
  });

  test("rejects ids with spaces, control characters or other symbols", () => {
    for (const id of [" ", "a b", " a", "a ", "a\tb", "a\nb", "a/b", "a:b", "ç", "a;b", "a\u0000"]) {
      expect(() => buildAgentSubject(id, "message.created")).toThrow(UnsafeSubjectTokenError);
    }
  });

  test("rejects empty, overlong and non-string ids", () => {
    expect(() => buildAgentSubject("", "message.created")).toThrow(UnsafeSubjectTokenError);
    expect(() => buildAgentSubject("a".repeat(65), "message.created")).toThrow(UnsafeSubjectTokenError);
    expect(() => buildAgentSubject(undefined as never, "message.created")).toThrow(UnsafeSubjectTokenError);
    expect(() => buildAgentSubject(42 as never, "message.created")).toThrow(UnsafeSubjectTokenError);
  });

  test("accepts a 64-character token and UUID-shaped ids", () => {
    expect(buildAgentSubject("a".repeat(64), "message.created")).toBe(
      `org.${"a".repeat(64)}.agents.message.created`,
    );
    expect(buildAgentSubject(ORG_A, "message.created")).toContain(ORG_A);
  });
});

describe("cross-organization isolation", () => {
  test("two different organizations never produce the same subject", () => {
    const ids = [ORG_A, ORG_B, "org-1", "org_1", "ORG-1", "org1", "a", "b"];
    for (const event of AGENT_EVENTS) {
      const subjects = ids.map((id) => buildAgentSubject(id, event));
      expect(new Set(subjects).size).toBe(ids.length);
    }
  });

  test("the same organization and event always produce the same subject", () => {
    expect(buildAgentSubject(ORG_A, "tool.requested")).toBe(buildAgentSubject(ORG_A, "tool.requested"));
  });

  test("a subject built for one organization never starts with another organization's prefix", () => {
    for (const event of AGENT_EVENTS) {
      const subjectA = buildAgentSubject(ORG_A, event);
      expect(subjectA.startsWith(`org.${ORG_B}.agents.`)).toBe(false);
    }
  });

  test("subject tokens keep the fixed shape org / <id> / agents / event", () => {
    for (const event of AGENT_EVENTS) {
      const tokens = buildAgentSubject(ORG_A, event).split(".");
      expect(tokens[0]).toBe("org");
      expect(tokens[1]).toBe(ORG_A);
      expect(tokens[2]).toBe("agents");
      expect(tokens.slice(3).join(".")).toBe(event);
      expect(tokens.some((token) => token === "*" || token === ">")).toBe(false);
    }
  });
});
