import { describe, expect, test } from "bun:test";
import {
  ACCOUNT_STATUSES,
  activeSupportSessionsQuerySchema,
  activeSupportSessionsResponseSchema,
  clientSchema,
  clientsListQuerySchema,
  clientsListResponseSchema,
} from "./platform-ops.ts";

const row = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  kind: "management_company" as const,
  ref_id: "",
  status: "provisioning" as const,
  plan_code: "basic",
  country_code: "CO",
  created_at: "2026-12-10T12:00:00.000Z",
};

describe("M59 account status contract", () => {
  test("lists every lifecycle state in order, provisioning first", () => {
    expect(ACCOUNT_STATUSES).toEqual(["provisioning", "active", "suspended", "closing", "closed"]);
  });

  test("clients list accepts a row in provisioning", () => {
    expect(clientsListResponseSchema.parse({ clients: [row] }).clients[0]?.status).toBe("provisioning");
  });

  test("clients list rejects an unknown status", () => {
    expect(clientsListResponseSchema.safeParse({ clients: [{ ...row, status: "gone" }] }).success).toBe(false);
  });

  test("the list query accepts the status filter provisioning and rejects an unknown one", () => {
    expect(clientsListQuerySchema.parse({ status: "provisioning" }).status).toBe("provisioning");
    expect(clientsListQuerySchema.safeParse({ status: "gone" }).success).toBe(false);
  });

  test("a single client row follows the same status set", () => {
    expect(clientSchema.safeParse({ ...row, status: "closing" }).success).toBe(true);
    expect(clientSchema.safeParse({ ...row, status: "invalid_status" }).success).toBe(false);
  });
});

describe("B1.2 active support sessions contract", () => {
  const session = {
    id: "77777777-7777-4777-8777-777777777777",
    operator_user_id: "user-1",
    coproperty_id: "22222222-2222-4222-8222-222222222222",
    reason: "Revisión con el equipo de soporte.",
    started_at: "2026-12-12T17:00:00.000Z",
    expires_at: "2026-12-12T21:00:00.000Z",
    break_glass: false,
  };

  test("accepts a list of own active sessions and an empty list", () => {
    expect(activeSupportSessionsResponseSchema.parse({ support_sessions: [session] }).support_sessions).toHaveLength(1);
    expect(activeSupportSessionsResponseSchema.parse({ support_sessions: [] }).support_sessions).toEqual([]);
  });

  test("rejects a session row without reason or with a malformed coproperty id", () => {
    const { reason: _reason, ...noReason } = session;
    expect(activeSupportSessionsResponseSchema.safeParse({ support_sessions: [noReason] }).success).toBe(false);
    expect(
      activeSupportSessionsResponseSchema.safeParse({ support_sessions: [{ ...session, coproperty_id: "x" }] }).success,
    ).toBe(false);
  });

  test("query limit is digits 1 to 100, optional", () => {
    expect(activeSupportSessionsQuerySchema.parse({}).limit).toBeUndefined();
    expect(activeSupportSessionsQuerySchema.parse({ limit: "50" }).limit).toBe("50");
    expect(activeSupportSessionsQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(activeSupportSessionsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(activeSupportSessionsQuerySchema.safeParse({ limit: "abc" }).success).toBe(false);
  });
});
