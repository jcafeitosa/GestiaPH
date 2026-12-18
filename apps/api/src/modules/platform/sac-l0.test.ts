// M33 L0 desk PII redaction (#304) without a database: contact and document patterns of free text.
// RF-143 / #415: o agente L0 (sem break-glass) nunca vê o dado cru; o nível autorizado (break-glass) vê.
import { describe, expect, test } from "bun:test";
import { l0Ticket, type TicketRow, redactPii } from "./sac-l0.ts";

const ticketRow = (overrides: Partial<TicketRow> = {}): TicketRow =>
  ({
    id: "t-1",
    copropertyId: "00000000-0000-0000-0000-000000000001",
    tier: "L0",
    status: "nuevo",
    priority: null,
    subject: "Llame al +57 300 123 4567, doc 1020304050, apto 101",
    requesterUserId: "usr-1234567890",
    assigneeUserId: "usr-0987654321",
    openedAt: new Date("2026-01-01T09:00:00Z"),
    firstResponseDueAt: null,
    resolutionDueAt: null,
    firstRespondedAt: null,
    resolvedAt: null,
    closedAt: null,
    ...overrides,
  } as TicketRow);

describe("L0 PII redaction", () => {
  test("masks e-mail, phone and document patterns", () => {
    expect(redactPii("Escriba a ana.perez@example.co")).toBe("Escriba a a********@example.co");
    expect(redactPii("Llame al +57 300 123 4567")).toBe("Llame al ***********67");
    expect(redactPii("Documento 1020304050")).toBe("Documento ******4050");
  });

  test("leaves text without PII untouched", () => {
    expect(redactPii("Fuga de agua en torre 1")).toBe("Fuga de agua en torre 1");
  });

  test("masks every occurrence", () => {
    const out = redactPii("a@x.co y b@y.co");
    expect(out).not.toContain("a@x.co");
    expect(out).not.toContain("b@y.co");
  });

  describe("l0Ticket view: L0 agent never sees raw PII, authorized level does", () => {
    const row = ticketRow();

    test("agente L0 (sem break-glass): subject, ids mascarados e pii=masked", () => {
      const view = l0Ticket(row, false);
      expect(view.pii).toBe("masked");
      // telefone e documento do subject estão mascarados (e-mail/telefone/documento, RF-143)
      expect(view.subject).not.toContain("+57 300 123 4567");
      expect(view.subject).not.toContain("1020304050");
      expect(view.subject).toContain("**********67");
      expect(view.subject).toContain("******4050");
      // ids mascarados (mantém só os últimos 4)
      expect(view.requester_user_id).not.toBe("usr-1234567890");
      expect(view.requester_user_id).toMatch(/7890$/);
      expect(view.assignee_user_id).not.toBe("usr-0987654321");
      expect(view.assignee_user_id).toMatch(/4321$/);
    });

    test("nível autorizado (break-glass): dados crues e pii=full", () => {
      const view = l0Ticket(row, true);
      expect(view.pii).toBe("full");
      expect(view.subject).toBe("Llame al +57 300 123 4567, doc 1020304050, apto 101");
      expect(view.requester_user_id).toBe("usr-1234567890");
      expect(view.assignee_user_id).toBe("usr-0987654321");
    });

    test("sem PII cru no subject não é alterado mesmo sem break-glass", () => {
      const view = l0Ticket(ticketRow({ subject: "Fuga de agua en torre 1" }), false);
      expect(view.subject).toBe("Fuga de agua en torre 1");
      expect(view.pii).toBe("masked");
    });
  });
});
