// M61 public pilot lead: validation (no database).
import { describe, expect, test } from "bun:test";
import { parsePilotLead } from "./pilot-lead.ts";

const valid = {
  name: "Rosa Mena",
  email: "Rosa@Admin.example",
  company: "Administraciones Andes",
  coproperty_count: 12,
  consent: true,
  consent_text: "Autorizo el tratamiento de mis datos personales conforme a la Ley 1581 de 2012.",
  consent_version: "2026-12",
};

function codeOf(out: unknown): string {
  expect(out).toBeInstanceOf(Response);
  return "";
}

describe("parsePilotLead", () => {
  test("accepts a complete body and lowercases the e-mail", () => {
    const out = parsePilotLead(valid);
    expect(out).not.toBeInstanceOf(Response);
    if (out instanceof Response) return;
    expect(out.email).toBe("rosa@admin.example");
    expect(out.honeypot).toBe(false);
  });

  test("a filled honeypot is flagged, not rejected", () => {
    const out = parsePilotLead({ ...valid, website: "http://spam.example" });
    expect(out).not.toBeInstanceOf(Response);
    if (!(out instanceof Response)) expect(out.honeypot).toBe(true);
  });

  test("consent must be exactly true", async () => {
    for (const consent of [false, "true", 1, undefined]) {
      const out = parsePilotLead({ ...valid, consent });
      codeOf(out);
      expect(((await (out as Response).json()) as { error: string }).error).toBe("consent_required");
    }
  });

  test("bad fields are 422 with a specific code", async () => {
    const cases: [Record<string, unknown>, string][] = [
      [{ name: "R" }, "invalid_name"],
      [{ email: "not-an-email" }, "invalid_email"],
      [{ company: "" }, "invalid_company"],
      [{ coproperty_count: 0 }, "invalid_coproperty_count"],
      [{ coproperty_count: 1.5 }, "invalid_coproperty_count"],
      [{ consent_text: "corto" }, "invalid_consent_text"],
      [{ consent_version: "" }, "invalid_consent_version"],
    ];
    for (const [patch, code] of cases) {
      const out = parsePilotLead({ ...valid, ...patch });
      expect(out).toBeInstanceOf(Response);
      expect((out as Response).status).toBe(422);
      expect(((await (out as Response).json()) as { error: string }).error).toBe(code);
    }
  });

  test("a non-object body is rejected", () => {
    for (const body of [null, "x", [1]]) expect(parsePilotLead(body)).toBeInstanceOf(Response);
  });
});
