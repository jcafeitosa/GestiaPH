// Canary (CISO P1, item 4): synthetic RH and minutiae values sent as extra fields are refused, and they appear in no
// result, event payload, access-log row, stored worker or console output produced during the flow.
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { Role } from "../../auth/roles.ts";
import type { NewEvent } from "../../events/event-store.ts";
import { weekdayMask } from "./worker-authorization-policy.ts";
import { parseDocumentBody } from "./worker-authorization-requests.ts";
import { createInMemoryWorkerAuthorizationRepository } from "./worker-authorization-repository.ts";
import { createWorkerAuthorizationService, type Actor } from "./worker-authorization-service.ts";

const CO = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const UNIT = "unit-a1";
const CANARY_RH = "ZZ+CANARY-RH";
const CANARY_MINUTIAE = "CANARY-MINUTIAE";
const RESIDENT: Actor = { userId: "u-res", roles: [Role.RESIDENTE], unitLinks: [UNIT] };
const PORTERIA: Actor = { userId: "u-port", roles: [Role.PORTERIA], unitLinks: [] };

const CONSOLE_METHODS = ["log", "info", "warn", "error", "debug"] as const;

const extraCanaryFields = () => ({
  raw: `PubDSK_1|1020304050|${CANARY_RH}|${CANARY_MINUTIAE}`,
  rh: CANARY_RH,
  minutiae: CANARY_MINUTIAE,
  birth_date: "2001-01-01",
  blood_type: CANARY_RH,
  photo: `data:image/png;base64,${CANARY_MINUTIAE}`,
});

describe("canary: RH and minutiae never leave the device", () => {
  let captured: string[] = [];
  const spies: { mockRestore: () => void }[] = [];

  beforeEach(() => {
    captured = [];
    for (const m of CONSOLE_METHODS) {
      spies.push(
        spyOn(console, m).mockImplementation((...args: unknown[]) => {
          captured.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
        }),
      );
    }
  });

  afterEach(() => {
    for (const s of spies) s.mockRestore();
    spies.length = 0;
  });

  test("a body with canary extras is refused and the refusal echoes nothing", () => {
    const parsed = parseDocumentBody({
      document_type: "CC",
      document_number: "1020304050",
      first_name: "Ana",
      first_surname: "Prueba",
      reader: "pdf417_cedula",
      ...extraCanaryFields(),
    });
    expect(parsed.ok).toBe(false);
    expect(JSON.stringify(parsed)).not.toContain("CANARY");
    expect(JSON.stringify(parsed)).not.toContain("ZZ+");
    expect(captured.join("\n")).not.toContain("CANARY");
  });

  test("the full flow with a valid minimal body leaks no canary anywhere", async () => {
    const repo = createInMemoryWorkerAuthorizationRepository();
    const events: NewEvent[] = [];
    const now = new Date("2030-06-03T15:00:00Z");
    let counter = 0;
    const service = createWorkerAuthorizationService({
      repo,
      clock: () => now,
      newId: () => `id-${++counter}`,
      pepperFor: async () => "p".repeat(40),
      sealDocument: async (_co, _row, _col, plain) => ({ ciphertext: `v1:sealed:${plain.length}`, keyId: "v1" }),
      supplierLinkActive: async () => true,
      emit: async (_co, event) => {
        events.push(event);
      },
      offsetMinutes: -300,
    });

    // The device parses the scan and sends only the minimal fields (what the body parser accepts).
    const minimal = parseDocumentBody({
      document_type: "CC",
      document_number: "1020304050",
      first_name: "Ana",
      first_surname: "Prueba",
      reader: "pdf417_cedula",
      client_event_id: randomUUID(),
    });
    expect(minimal.ok).toBe(true);
    if (!minimal.ok) return;

    const created = await service.requestAuthorization(CO, RESIDENT, {
      unitId: UNIT,
      documentType: minimal.value.documentType,
      documentNumber: minimal.value.documentNumber,
      firstName: minimal.value.firstName,
      secondName: minimal.value.secondName,
      firstSurname: minimal.value.firstSurname,
      secondSurname: minimal.value.secondSurname,
      serviceType: "domestica",
      validFrom: "2030-06-01",
      validTo: "2030-06-30",
      weekdays: weekdayMask([1, 2, 3, 4, 5]),
      window: { startMinute: 480, endMinute: 1080 },
      notes: null,
      supplierId: null,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const entry = await service.recordEntry(CO, PORTERIA, {
      clientEventId: randomUUID(),
      authorizationId: created.value.id,
      reader: "pdf417_cedula",
    });
    expect(entry.ok).toBe(true);

    const worker = await repo.getWorker(CO, created.value.workerId);
    const dump = JSON.stringify({
      created,
      entry,
      worker,
      accessLog: await repo.listAccessEvents(CO),
      events,
      console: captured,
    });
    expect(dump).not.toContain("CANARY");
    expect(dump).not.toContain("ZZ+");
    expect(dump).not.toContain("2001-01-01");
    expect(captured.join("\n")).not.toContain("CANARY");
  });
});
