// M61 sales rules without a database: lead validation (RN-4), stage transitions (RN-1), masking (T-5).
import { describe, expect, test } from "bun:test";
import { checkStageTransition, maskLeadRow, parseLeadInput } from "./sales.ts";

const valid = {
  company_name: "Administración Norte SAS",
  contact_name: "Laura Gómez",
  contact_email: "Laura.Gomez@norte.test",
  source: "referral",
};

describe("M61 lead input", () => {
  test("accepts a B2B lead and normalises the e-mail", () => {
    const parsed = parseLeadInput(valid);
    expect(parsed).not.toBeInstanceOf(Response);
    if (parsed instanceof Response) return;
    expect(parsed.contactEmail).toBe("laura.gomez@norte.test");
    expect(parsed.countryCode).toBe("CO");
    expect(parsed.contactPhone).toBeNull();
  });

  test("T-3 / RN-4: a lead without a company is rejected with 422", async () => {
    const { company_name: _omit, ...withoutCompany } = valid;
    const res = parseLeadInput(withoutCompany);
    expect(res).toBeInstanceOf(Response);
    expect((res as Response).status).toBe(422);
    expect(((await (res as Response).json()) as { error: string }).error).toBe("invalid_company");
  });

  test("rejects a blank company, a bad e-mail and an unknown source with 422", () => {
    expect((parseLeadInput({ ...valid, company_name: "   " }) as Response).status).toBe(422);
    expect((parseLeadInput({ ...valid, contact_email: "no-es-correo" }) as Response).status).toBe(422);
    expect((parseLeadInput({ ...valid, source: "cold_call" }) as Response).status).toBe(422);
  });
});

describe("M61 stage transitions (RN-1)", () => {
  test("T-1: an invalid move fails with 409", async () => {
    const res = checkStageTransition("new", "proposal");
    if (!res) throw new Error("expected a 409 response");
    expect(res.status).toBe(409);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_transition");
  });

  test("valid moves pass", () => {
    expect(checkStageTransition("new", "qualified")).toBeNull();
    expect(checkStageTransition("qualified", "proposal")).toBeNull();
    expect(checkStageTransition("proposal", "lost")).toBeNull();
  });

  test("won is only reachable through the won endpoint", () => {
    expect(checkStageTransition("proposal", "won")?.status).toBe(409);
  });

  test("closed stages do not move", () => {
    expect(checkStageTransition("lost", "new")?.status).toBe(409);
    expect(checkStageTransition("won", "lost")?.status).toBe(409);
  });
});

describe("M61 pipeline masking (T-5)", () => {
  test("list rows carry no full e-mail or phone", () => {
    const row = maskLeadRow({
      id: "11111111-1111-4111-8111-111111111111",
      company_name: "Administración Norte SAS",
      contact_name: "Laura Gómez",
      contact_email: "laura.gomez@norte.test",
      contact_phone: "+57 300 000 0000",
      source: "referral",
      stage: "new",
      owner_id: "u1",
      country_code: "CO",
      created_at: new Date("2026-12-10T00:00:00Z"),
    });
    expect(row.contact_email).toBe("l***@norte.test");
    expect(row.contact_name).toBe("L*** G***");
    expect(JSON.stringify(row)).not.toContain("laura.gomez");
    expect(JSON.stringify(row)).not.toContain("300 000");
  });
});
