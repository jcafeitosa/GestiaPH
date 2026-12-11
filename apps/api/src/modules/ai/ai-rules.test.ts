// M19 AI pure rules (no database): budget guard fails closed, budget day is America/Bogota, PII minimizer covers the
// Colombian formats (CC, NIT, celular, e-mail), drafts never count as sent, and request validation is strict.
import { describe, expect, test } from "bun:test";
import { isKnownModelId, LLM_MODELS } from "../../integrations/ai/models.ts";
import {
  AI_ASK_ROLES,
  AI_PURPOSES,
  AI_USAGE_ROLES,
  ASK_PURPOSES,
  budgetDayStart,
  budgetDecision,
  DEFAULT_MODEL_BY_PURPOSE,
  FRAUD_RISK_PURPOSE,
  minimizePii,
  resultStatusFor,
  validateAskInput,
} from "./ai-rules.ts";

describe("budget guard: fail closed without a configured limit", () => {
  test("missing row (null) and NULL limit both refuse with aiDisabled", () => {
    expect(budgetDecision(null, 0)).toEqual({ ok: false, error: "ai_disabled" });
    expect(budgetDecision(undefined, 0)).toEqual({ ok: false, error: "ai_disabled" });
  });

  test("a negative or fractional limit is not a limit: aiDisabled", () => {
    expect(budgetDecision(-1, 0)).toEqual({ ok: false, error: "ai_disabled" });
    expect(budgetDecision(10.5, 0)).toEqual({ ok: false, error: "ai_disabled" });
  });

  test("runs allowed while used tokens are below the limit", () => {
    expect(budgetDecision(100, 0)).toEqual({ ok: true });
    expect(budgetDecision(100, 99)).toEqual({ ok: true });
  });

  test("used tokens at or above the limit refuse with budgetExhausted; limit 0 refuses at once", () => {
    expect(budgetDecision(100, 100)).toEqual({ ok: false, error: "budget_exhausted" });
    expect(budgetDecision(100, 250)).toEqual({ ok: false, error: "budget_exhausted" });
    expect(budgetDecision(0, 0)).toEqual({ ok: false, error: "budget_exhausted" });
  });
});

describe("budget day: America/Bogota, no offset constant in code", () => {
  test("03:00 UTC is 22:00 of the previous day in Bogota: the day started at 05:00 UTC of that previous day", () => {
    expect(budgetDayStart(new Date("2026-12-10T03:00:00Z")).toISOString()).toBe("2026-12-09T05:00:00.000Z");
  });

  test("the instant 05:00 UTC is local midnight: a new day starts exactly there", () => {
    expect(budgetDayStart(new Date("2026-12-10T05:00:00Z")).toISOString()).toBe("2026-12-10T05:00:00.000Z");
    expect(budgetDayStart(new Date("2026-12-10T04:59:59Z")).toISOString()).toBe("2026-12-09T05:00:00.000Z");
  });
});

describe("PII minimizer: Colombian formats never reach the provider payload", () => {
  test("cédula (CC) with dotted thousands and with the C.C. abbreviation", () => {
    expect(minimizePii("Soy el residente con CC 1.020.304.050 del apto 302").text).toBe(
      "Soy el residente con CC [REDACTED:document] del apto 302",
    );
    expect(minimizePii("C.C. No. 80123456 pidió cambio").text).toBe("C.C. No. [REDACTED:document] pidió cambio");
  });

  test("cédula keyword in words, with and without the number sign", () => {
    expect(minimizePii("cédula de ciudadanía: 1020304050").text).toBe("cédula de ciudadanía: [REDACTED:document]");
    expect(minimizePii("documento # 79.456.123").text).toBe("documento # [REDACTED:document]");
  });

  test("NIT with check digit", () => {
    expect(minimizePii("Factura al NIT 900.123.456-7 de la copropiedad").text).toBe(
      "Factura al NIT [REDACTED:document] de la copropiedad",
    );
  });

  test("bare 7 to 10 digit runs are treated as possible document numbers", () => {
    expect(minimizePii("respuesta 12345678 ya enviada").text).toBe("respuesta [REDACTED:document] ya enviada");
  });

  test("Colombian celular numbers in every common format", () => {
    for (const phone of ["300 123 4567", "3001234567", "300-123-4567", "310.555.0199", "+57 300 123 4567", "57 3101234567"]) {
      const out = minimizePii(`Llamar al ${phone} hoy`);
      expect(out.text).toBe("Llamar al [REDACTED:phone] hoy");
      expect(out.redactions.phone).toBe(1);
    }
  });

  test("e-mail addresses", () => {
    const out = minimizePii("Escribir a juan.perez+copro@mail.com.co urgente");
    expect(out.text).toBe("Escribir a [REDACTED:email] urgente");
    expect(out.redactions).toEqual({ email: 1, phone: 0, document: 0 });
  });

  test("amounts and unit numbers are kept, so the assistant can still answer about them", () => {
    const text = "Saldo de $1.500.000 en el apto 302, torre 2, pago del 15/01/2027";
    expect(minimizePii(text).text).toBe(text);
  });

  test("counts only, per kind", () => {
    const out = minimizePii("CC 1.020.304.050, 300 123 4567 y ana@x.co");
    expect(out.redactions).toEqual({ email: 1, phone: 1, document: 1 });
    expect(out.text).not.toMatch(/1\.020|300 123|ana@/);
  });
});

describe("approval rule: outbound text is only a draft", () => {
  test("replies and portero output are drafts pending approval; internal purposes complete", () => {
    expect(resultStatusFor("reply")).toBe("draft_pending_approval");
    expect(resultStatusFor("portero")).toBe("draft_pending_approval");
    expect(resultStatusFor("classify")).toBe("completed");
    expect(resultStatusFor("summarize")).toBe("completed");
  });
});

describe("request validation and roles", () => {
  test("defaults to purpose reply and trims the question", () => {
    expect(validateAskInput({ question: "  ¿Cuándo es la asamblea?  " })).toEqual({
      ok: true,
      value: { purpose: "reply", question: "¿Cuándo es la asamblea?" },
    });
  });

  test("rejects non-objects, unknown purposes and empty or oversized questions", () => {
    expect(validateAskInput(null)).toEqual({ ok: false, error: "invalid_body" });
    expect(validateAskInput([])).toEqual({ ok: false, error: "invalid_body" });
    expect(validateAskInput({ question: "x", purpose: "sell" })).toEqual({ ok: false, error: "invalid_purpose" });
    expect(validateAskInput({ question: "   " })).toEqual({ ok: false, error: "invalid_question" });
    expect(validateAskInput({ question: "x".repeat(2001) })).toEqual({ ok: false, error: "invalid_question" });
    expect(validateAskInput({ question: 7 })).toEqual({ ok: false, error: "invalid_question" });
  });

  test("role gates: ask for admin and presidente; usage for admin only", () => {
    expect([...AI_ASK_ROLES].sort()).toEqual(["admin_ph", "presidente_consejo"]);
    expect([...AI_USAGE_ROLES]).toEqual(["admin_ph"]);
  });

  test("every default model is in the registry, and the registry holds the four agreed ids", () => {
    for (const id of Object.values(DEFAULT_MODEL_BY_PURPOSE)) expect(isKnownModelId(id)).toBe(true);
    const registered: string[] = Object.values(LLM_MODELS);
    expect(registered.sort()).toEqual(["claude-fable-5-2", "claude-haiku-5-5", "claude-opus-5-5", "claude-sonnet-5-5"]);
    expect(isKnownModelId("gpt-unknown")).toBe(false);
  });
});

describe("fraud_risk_assessment purpose: decision support only, never on the ask endpoint", () => {
  test("the purpose exists, is a known model default, and is excluded from the ask endpoint", () => {
    expect(AI_PURPOSES).toContain(FRAUD_RISK_PURPOSE);
    expect(FRAUD_RISK_PURPOSE).toBe("fraud_risk_assessment");
    expect(ASK_PURPOSES).not.toContain(FRAUD_RISK_PURPOSE);
    expect(isKnownModelId(DEFAULT_MODEL_BY_PURPOSE.fraud_risk_assessment)).toBe(true);
    expect(validateAskInput({ question: "x", purpose: "fraud_risk_assessment" })).toEqual({ ok: false, error: "invalid_purpose" });
  });

  test("its result is internal data, never a draft pending approval", () => {
    expect(resultStatusFor("fraud_risk_assessment")).toBe("completed");
  });
});
