import { describe, expect, test } from "bun:test";
import { ACCOUNT_STATUSES, clientSchema, clientsListQuerySchema, clientsListResponseSchema } from "./platform-ops.ts";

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
