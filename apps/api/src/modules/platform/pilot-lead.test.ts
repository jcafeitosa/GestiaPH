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
  consent_version: "pilot-provisional-1",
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
      [{ consent_version: "" }, "invalid_consent_version"],
    ];
    for (const [patch, code] of cases) {
      const out = parsePilotLead({ ...valid, ...patch });
      expect(out).toBeInstanceOf(Response);
      expect((out as Response).status).toBe(422);
      expect(((await (out as Response).json()) as { error: string }).error).toBe(code);
    }
  });

  test("C1 controls and Unicode spaces in e-mail, name or company are 422 (explicit code points)", async () => {
    const badEmails = [
      "rosa\u0085@admin.example",
      "rosa\u0080@admin.example",
      "ros\u009Fa@admin.example",
      "rosa@admin\u00A0.example",
      "rosa@admin\u2003.example",
      "rosa@admin.exam\u2028ple",
      "ros\u0007a@admin.example",
      "rosa\u007F@admin.example",
      "rosa@adm\uFEFFin.example",
    ];
    for (const email of badEmails) {
      const out = parsePilotLead({ ...valid, email });
      expect(out).toBeInstanceOf(Response);
      expect(((await (out as Response).json()) as { error: string }).error).toBe("invalid_email");
    }
    const badName = parsePilotLead({ ...valid, name: "Ana\u0085Prueba" });
    expect(badName).toBeInstanceOf(Response);
    expect(((await (badName as Response).json()) as { error: string }).error).toBe("invalid_name");
    const badCompany = parsePilotLead({ ...valid, company: "Empresa\u009FX" });
    expect(badCompany).toBeInstanceOf(Response);
    expect(((await (badCompany as Response).json()) as { error: string }).error).toBe("invalid_company");
  });

  test("a non-object body is rejected", () => {
    for (const body of [null, "x", [1]]) expect(parsePilotLead(body)).toBeInstanceOf(Response);
  });
});
