import { describe, expect, test } from "bun:test";
import { DOMAIN_EVENT_PAYLOADS, parseDomainEvent, UNVERIFIED_EVENT_TYPES } from "./events.ts";

const uuid = "11111111-1111-4111-8111-111111111111";

describe("#360 events in the catalog (M73 RN-6: an event without catalog does not enter)", () => {
  test("pqrs.case.status_changed.v1 parses the payload changePqrsStatus emits", () => {
    const parsed = parseDomainEvent("pqrs.case.status_changed.v1", {
      pqrs_id: "pqrs-002", coproperty_id: uuid, from_status: "open", to_status: "in_progress", actor: "user-1",
    });
    expect(parsed.known).toBe(true);
  });

  test("pqrs.case.status_changed.v1 rejects extra fields, so the subject cannot leak into the event", () => {
    expect(() =>
      parseDomainEvent("pqrs.case.status_changed.v1", {
        pqrs_id: "pqrs-002", coproperty_id: uuid, from_status: "open", to_status: "closed", actor: "user-1", subject: "Humedad",
      }),
    ).toThrow();
  });

  test("pqrs.case.escalated.v1 parses the minimal payload escalatePqrs emits (D-1, D-2)", () => {
    const parsed = parseDomainEvent("pqrs.case.escalated.v1", {
      pqrs_id: "pqrs-002", coproperty_id: uuid, radicado_number: 42, target_module: "M21", actor: "user-1",
      occurred_at: "2026-12-16T15:00:00.000Z",
    });
    expect(parsed.known).toBe(true);
  });

  test("pqrs.case.escalated.v1 rejects extra fields, so the subject and the answer cannot leak into the event", () => {
    expect(() =>
      parseDomainEvent("pqrs.case.escalated.v1", {
        pqrs_id: "pqrs-002", coproperty_id: uuid, radicado_number: 42, target_module: "M21", actor: "user-1",
        occurred_at: "2026-12-16T15:00:00.000Z", subject: "Humedad",
      }),
    ).toThrow();
  });

  test("pqrs.case.escalated.v1 refuses a target outside the escalation list (M5 itself is not a target)", () => {
    expect(() =>
      parseDomainEvent("pqrs.case.escalated.v1", {
        pqrs_id: "pqrs-002", coproperty_id: uuid, radicado_number: 42, target_module: "M5", actor: "user-1",
        occurred_at: "2026-12-16T15:00:00.000Z",
      }),
    ).toThrow();
  });

  test("governance.approval.voted.v1 parses the vote payload, including a null subject", () => {
    const parsed = parseDomainEvent("governance.approval.voted.v1", {
      approval_id: "appr-001", voter: "user-1", vote: "approve", new_status: "pending",
      module_ref: "M36", subject_type: null, subject_id: null,
    });
    expect(parsed.known).toBe(true);
  });
});

describe("domain event catalog", () => {
  test("notice payload as emitted by communications/store.ts parses", () => {
    const parsed = parseDomainEvent("communications.notice.published.v1", {
      announcement_id: uuid, layer: "informativo", audience_kind: "conjunto",
      published_at: "2026-12-12T15:00:00.000Z",
    });
    expect(parsed.known).toBe(true);
  });

  test("notice read payload as emitted by communications/store.ts parses", () => {
    const parsed = parseDomainEvent("communications.notice.read.v1", { announcement_id: uuid });
    expect(parsed.known).toBe(true);
    expect(() => parseDomainEvent("communications.notice.read.v1", { announcement_id: "x" })).toThrow();
  });

  test("reservation payload as emitted by operations/store.ts parses (no wifi buffer fields)", () => {
    const parsed = parseDomainEvent("reservation.booking.confirmed.v1", {
      reservationId: uuid, commonAreaId: uuid, unitId: uuid, bookerUserId: "user-1",
      startsAt: "2026-12-12T15:00:00.000Z", endsAt: "2026-12-12T16:00:00.000Z", maxOccupancy: null,
    });
    expect(parsed.known).toBe(true);
  });

  test("known type with invalid payload throws instead of being silently dropped", () => {
    expect(() => parseDomainEvent("poll.poll.published.v1", { poll_id: "not-a-uuid" })).toThrow();
  });

  test("unknown future type is forward-compatible", () => {
    expect(parseDomainEvent("cartera.cuota.vencida.v1", { anything: true }).known).toBe(false);
  });

  test("verified and unverified catalogs do not overlap", () => {
    for (const type of UNVERIFIED_EVENT_TYPES) expect(type in DOMAIN_EVENT_PAYLOADS).toBe(false);
  });
});
