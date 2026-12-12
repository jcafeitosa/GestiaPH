import { describe, expect, test } from "bun:test";
import {
  assertCanAttachEvidence,
  assertCanClose,
  assertCanReadCalendar,
  assertCanReceiveReminder,
  assertDateRange,
  assertObligationInput,
  assertUniqueSourceRef,
  assertWithinContactWindow,
  buildSourceRef,
  classifyDeadline,
  type ContactWindow,
  deriveStatus,
  DomainError,
  formatCalendarDate,
  formatDueDateForDisplay,
  isInDateRange,
  isWithinContactWindow,
  nextOccurrence,
  parseCalendarDate,
  planReminderDays,
  transitionObligation,
  utcDay,
} from "./domain.ts";

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "no_error";
}

// Janela de teste (fixture, não valor legal): 08:00-18:00 em UTC-5.
const WINDOW: ContactWindow = { startMinute: 8 * 60, endMinute: 18 * 60, utcOffsetMinutes: -300 };

const validInput = {
  title: "Exógena DIAN",
  area: "DIAN",
  dueDate: "2027-03-31",
  ownerRole: "admin_ph",
  councilSignatureRequired: false,
  countryCode: "CO",
  sourceRef: null,
};

describe("M44 datas e fuso", () => {
  test("parse aceita YYYY-MM-DD e rejeita datas inexistentes", () => {
    expect(parseCalendarDate("2026-12-10").toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(codeOf(() => parseCalendarDate("2026-02-30"))).toBe("invalid_date");
    expect(codeOf(() => parseCalendarDate("10/12/2026"))).toBe("invalid_date");
  });

  test("formatCalendarDate é o inverso de parse", () => {
    expect(formatCalendarDate(parseCalendarDate("2028-02-29"))).toBe("2028-02-29");
  });

  test("apresentação de data de calendário não desloca o dia (formatada em UTC)", () => {
    const expected = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", dateStyle: "medium" }).format(
      parseCalendarDate("2026-12-10"),
    );
    expect(formatDueDateForDisplay(parseCalendarDate("2026-12-10"))).toBe(expected);
  });
});

describe("M44 máquina de estados (D-5)", () => {
  test("pendiente -> vencida -> cumplida", () => {
    let s = transitionObligation("pendiente", "mark_overdue");
    expect(s).toBe("vencida");
    s = transitionObligation(s, "close");
    expect(s).toBe("cumplida");
  });

  test("pendiente pode fechar direto", () => {
    expect(transitionObligation("pendiente", "close")).toBe("cumplida");
  });

  test("cumplida é terminal", () => {
    expect(codeOf(() => transitionObligation("cumplida", "close"))).toBe("invalid_obligation_transition");
    expect(codeOf(() => transitionObligation("cumplida", "mark_overdue"))).toBe("invalid_obligation_transition");
  });

  test("vencida não volta a mark_overdue", () => {
    expect(codeOf(() => transitionObligation("vencida", "mark_overdue"))).toBe("invalid_obligation_transition");
  });

  test("deriveStatus marca vencida só quando o dia do vencimento já passou", () => {
    const due = parseCalendarDate("2026-12-10");
    expect(deriveStatus("pendiente", due, new Date("2026-12-10T23:59:00Z"))).toBe("pendiente");
    expect(deriveStatus("pendiente", due, new Date("2026-12-11T00:00:00Z"))).toBe("vencida");
    expect(deriveStatus("cumplida", due, new Date("2027-01-01T00:00:00Z"))).toBe("cumplida");
  });
});

describe("M44 classificação vencida / próxima", () => {
  const now = new Date("2026-12-10T15:00:00Z");
  const window = 7;

  test("cumplida é closed", () => {
    expect(
      classifyDeadline({ status: "cumplida", dueDate: parseCalendarDate("2026-01-01"), now, upcomingWindowDays: window }),
    ).toBe("closed");
  });

  test("vencimento anterior ao dia de now é overdue", () => {
    expect(
      classifyDeadline({ status: "pendiente", dueDate: parseCalendarDate("2026-12-09"), now, upcomingWindowDays: window }),
    ).toBe("overdue");
  });

  test("status vencida é overdue mesmo com data futura", () => {
    expect(
      classifyDeadline({ status: "vencida", dueDate: parseCalendarDate("2026-12-20"), now, upcomingWindowDays: window }),
    ).toBe("overdue");
  });

  test("vence hoje e dentro da janela é upcoming; no limite inclusive", () => {
    expect(
      classifyDeadline({ status: "pendiente", dueDate: parseCalendarDate("2026-12-10"), now, upcomingWindowDays: window }),
    ).toBe("upcoming");
    expect(
      classifyDeadline({ status: "pendiente", dueDate: parseCalendarDate("2026-12-17"), now, upcomingWindowDays: window }),
    ).toBe("upcoming");
  });

  test("além da janela é later", () => {
    expect(
      classifyDeadline({ status: "pendiente", dueDate: parseCalendarDate("2026-12-18"), now, upcomingWindowDays: window }),
    ).toBe("later");
  });

  test("janela inválida é recusada", () => {
    expect(
      codeOf(() =>
        classifyDeadline({ status: "pendiente", dueDate: parseCalendarDate("2026-12-18"), now, upcomingWindowDays: -1 }),
      ),
    ).toBe("invalid_window");
  });
});

describe("M44 cadastro e origem (RN-6, RN-8)", () => {
  test("entrada válida passa", () => {
    expect(() => assertObligationInput(validInput)).not.toThrow();
  });

  test("área fora do enum é recusada", () => {
    expect(codeOf(() => assertObligationInput({ ...validInput, area: "FISCAL" }))).toBe("invalid_obligation_input");
  });

  test("responsável é obrigatório (owner_role)", () => {
    expect(codeOf(() => assertObligationInput({ ...validInput, ownerRole: "  " }))).toBe("invalid_obligation_input");
  });

  test("somente CO é aceito (RN-8)", () => {
    expect(codeOf(() => assertObligationInput({ ...validInput, countryCode: "BR" }))).toBe("unsupported_country");
  });

  test("data inválida é recusada no cadastro", () => {
    expect(codeOf(() => assertObligationInput({ ...validInput, dueDate: "2027-13-01" }))).toBe("invalid_date");
  });

  test("source_ref com origem conhecida é aceito; origem desconhecida é recusada", () => {
    expect(() => assertObligationInput({ ...validInput, sourceRef: "policy:pol-123" })).not.toThrow();
    expect(codeOf(() => assertObligationInput({ ...validInput, sourceRef: "manual:x" }))).toBe("invalid_source_ref");
  });

  test("buildSourceRef monta origem e recusa ref vazia ou com espaço", () => {
    expect(buildSourceRef("catalog", "DIAN-EXOGENA:2027-03-31")).toBe("catalog:DIAN-EXOGENA:2027-03-31");
    expect(codeOf(() => buildSourceRef("policy", "  "))).toBe("invalid_source_ref");
    expect(codeOf(() => buildSourceRef("policy", "pol 123"))).toBe("invalid_source_ref");
  });

  test("source_ref repetido é duplicate_source (T-2)", () => {
    const existing = new Set(["policy:pol-123"]);
    expect(codeOf(() => assertUniqueSourceRef(existing, "policy:pol-123"))).toBe("duplicate_source");
    expect(() => assertUniqueSourceRef(existing, "policy:pol-999")).not.toThrow();
  });

  test("source_ref é normalizado no cadastro e a unicidade usa o valor normalizado", () => {
    const normalized = assertObligationInput({ ...validInput, sourceRef: "policy: pol-1 " });
    expect(normalized.sourceRef).toBe("policy:pol-1");
    const sourceRef = normalized.sourceRef ?? "";
    expect(codeOf(() => assertUniqueSourceRef(new Set(["policy:pol-1"]), sourceRef))).toBe("duplicate_source");
  });
});

describe("M44 recorrência", () => {
  test("mês com clamp: 31/jan + 1 mês = último dia de fevereiro", () => {
    expect(formatCalendarDate(nextOccurrence(parseCalendarDate("2027-01-31"), { unit: "month", interval: 1 }))).toBe(
      "2027-02-28",
    );
    expect(formatCalendarDate(nextOccurrence(parseCalendarDate("2028-01-31"), { unit: "month", interval: 1 }))).toBe(
      "2028-02-29",
    );
  });

  test("ano bissexto: 29/fev + 1 ano = 28/fev", () => {
    expect(formatCalendarDate(nextOccurrence(parseCalendarDate("2028-02-29"), { unit: "year", interval: 1 }))).toBe(
      "2029-02-28",
    );
  });

  test("dia e intervalo inválido", () => {
    expect(formatCalendarDate(nextOccurrence(parseCalendarDate("2026-12-10"), { unit: "day", interval: 15 }))).toBe(
      "2026-12-25",
    );
    expect(codeOf(() => nextOccurrence(parseCalendarDate("2026-12-10"), { unit: "month", interval: 0 }))).toBe(
      "invalid_recurrence",
    );
  });
});

describe("M44 leitura e faixa (D-4, seção 3)", () => {
  test("papéis com leitura: admin_ph, consejo, revisor_fiscal, accountant, director", () => {
    for (const role of ["admin_ph", "presidente", "consejero", "tesorero", "secretario", "revisor_fiscal", "accountant", "director"]) {
      expect(() => assertCanReadCalendar(role)).not.toThrow();
    }
  });

  test("residente, staff e agente não leem o calendário (T-1)", () => {
    for (const role of ["residente", "staff", "porteria", "agent"]) {
      expect(codeOf(() => assertCanReadCalendar(role))).toBe("forbidden_role");
    }
  });

  test("faixa from/to inclusiva; from > to é invalid_range", () => {
    const range = assertDateRange("2026-12-01", "2026-12-31");
    expect(isInDateRange(parseCalendarDate("2026-12-01"), range)).toBe(true);
    expect(isInDateRange(parseCalendarDate("2026-12-31"), range)).toBe(true);
    expect(isInDateRange(parseCalendarDate("2027-01-01"), range)).toBe(false);
    expect(codeOf(() => assertDateRange("2026-12-31", "2026-12-01"))).toBe("invalid_range");
  });

  test("isInDateRange compara dias UTC: vencimento com hora no dia `to` entra na faixa", () => {
    const range = assertDateRange("2026-12-01", "2026-12-31");
    expect(isInDateRange(new Date("2026-12-31T12:00:00Z"), range)).toBe(true);
    expect(isInDateRange(new Date("2026-12-01T00:00:00Z"), range)).toBe(true);
    expect(isInDateRange(new Date("2026-11-30T23:59:59Z"), range)).toBe(false);
    expect(isInDateRange(new Date("2027-01-01T00:00:00Z"), range)).toBe(false);
  });
});

describe("M44 evidência e fechamento (RN-2, RN-3, RN-7, T-3, T-4, T-5)", () => {
  const base = {
    actorRole: "admin_ph",
    status: "pendiente" as const,
    evidenceDocumentId: "doc-1",
    councilSignatureRequired: false,
    signatureRef: null,
  };

  test("admin_ph fecha com evidência", () => {
    expect(() => assertCanClose(base)).not.toThrow();
  });

  test("fechar sem evidência é evidence_required (T-3)", () => {
    expect(codeOf(() => assertCanClose({ ...base, evidenceDocumentId: null }))).toBe("evidence_required");
  });

  test("council_signature_required sem assinatura é recusado (T-4)", () => {
    expect(codeOf(() => assertCanClose({ ...base, councilSignatureRequired: true }))).toBe(
      "council_signature_required",
    );
    expect(() => assertCanClose({ ...base, councilSignatureRequired: true, signatureRef: "acta-7" })).not.toThrow();
  });

  test("consejo fecha somente quando a obrigação exige assinatura do consejo", () => {
    const council = { ...base, actorRole: "presidente", councilSignatureRequired: true, signatureRef: "acta-7" };
    expect(() => assertCanClose(council)).not.toThrow();
    expect(codeOf(() => assertCanClose({ ...council, councilSignatureRequired: false }))).toBe("forbidden_role");
  });

  test("agente nunca fecha (T-5)", () => {
    expect(codeOf(() => assertCanClose({ ...base, actorRole: "agent" }))).toBe("human_only_action");
  });

  test("papel sem permissão não fecha", () => {
    expect(codeOf(() => assertCanClose({ ...base, actorRole: "revisor_fiscal" }))).toBe("forbidden_role");
  });

  test("obrigação cumplida não fecha de novo", () => {
    expect(codeOf(() => assertCanClose({ ...base, status: "cumplida" }))).toBe("invalid_obligation_transition");
  });

  test("anexar evidência: só admin_ph, e não em obrigação cumplida", () => {
    expect(() => assertCanAttachEvidence({ role: "admin_ph", status: "vencida" })).not.toThrow();
    expect(codeOf(() => assertCanAttachEvidence({ role: "accountant", status: "pendiente" }))).toBe("forbidden_role");
    expect(codeOf(() => assertCanAttachEvidence({ role: "agent", status: "pendiente" }))).toBe("human_only_action");
    expect(codeOf(() => assertCanAttachEvidence({ role: "admin_ph", status: "cumplida" }))).toBe(
      "invalid_obligation_transition",
    );
  });
});

describe("M44 lembretes e franja (RN-5, T-7)", () => {
  test("planeja dias de lembrete antes do vencimento, ordenados", () => {
    const plan = planReminderDays({
      dueDate: parseCalendarDate("2026-12-20"),
      now: new Date("2026-12-10T10:00:00Z"),
      status: "pendiente",
      offsetsDays: [1, 7, 7],
    });
    expect(plan.map((p) => formatCalendarDate(p.reminderDay))).toEqual(["2026-12-13", "2026-12-19"]);
    expect(plan.map((p) => p.offsetDays)).toEqual([7, 1]);
  });

  test("dias de lembrete já passados não são planejados", () => {
    const plan = planReminderDays({
      dueDate: parseCalendarDate("2026-12-12"),
      now: new Date("2026-12-10T10:00:00Z"),
      status: "pendiente",
      offsetsDays: [7, 2],
    });
    expect(plan.map((p) => p.offsetDays)).toEqual([2]);
  });

  test("obrigação cumplida não gera lembrete", () => {
    expect(
      planReminderDays({
        dueDate: parseCalendarDate("2026-12-20"),
        now: new Date("2026-12-10T10:00:00Z"),
        status: "cumplida",
        offsetsDays: [7],
      }),
    ).toEqual([]);
  });

  test("antecedência negativa ou fracionada é recusada", () => {
    expect(
      codeOf(() =>
        planReminderDays({
          dueDate: parseCalendarDate("2026-12-20"),
          now: new Date("2026-12-10T10:00:00Z"),
          status: "pendiente",
          offsetsDays: [1.5],
        }),
      ),
    ).toBe("invalid_reminder_offset");
  });

  test("instante dentro da franja em Bogota (UTC-5) é permitido", () => {
    // 15:00 UTC = 10:00 Bogota
    expect(isWithinContactWindow(new Date("2026-12-10T15:00:00Z"), WINDOW)).toBe(true);
    // 13:00 UTC = 08:00 Bogota (início inclusivo)
    expect(isWithinContactWindow(new Date("2026-12-10T13:00:00Z"), WINDOW)).toBe(true);
  });

  test("fora da franja é recusado: antes, no fim exclusivo e à noite (T-7)", () => {
    // 12:59 UTC = 07:59 Bogota
    expect(isWithinContactWindow(new Date("2026-12-10T12:59:00Z"), WINDOW)).toBe(false);
    // 23:00 UTC = 18:00 Bogota (fim exclusivo)
    expect(isWithinContactWindow(new Date("2026-12-10T23:00:00Z"), WINDOW)).toBe(false);
    expect(codeOf(() => assertWithinContactWindow(new Date("2026-12-11T02:00:00Z"), WINDOW))).toBe(
      "outside_contact_window",
    );
  });

  test("franja inválida é recusada", () => {
    expect(
      codeOf(() => isWithinContactWindow(new Date(), { startMinute: 600, endMinute: 480, utcOffsetMinutes: -300 })),
    ).toBe("invalid_contact_window");
  });

  test("lembrete só para administração e consejo", () => {
    expect(() => assertCanReceiveReminder("admin_ph")).not.toThrow();
    expect(() => assertCanReceiveReminder("tesorero")).not.toThrow();
    expect(codeOf(() => assertCanReceiveReminder("residente"))).toBe("forbidden_role");
    expect(codeOf(() => assertCanReceiveReminder("accountant"))).toBe("forbidden_role");
  });
});

describe("M44 utilitários", () => {
  test("utcDay descarta a hora", () => {
    expect(utcDay(new Date("2026-12-10T23:59:59Z")).toISOString()).toBe("2026-12-10T00:00:00.000Z");
  });
});
