import { describe, expect, test } from "bun:test";
import { parseDomainEvent } from "./events.ts";

// #360 / RF-078: every relevant work-task and admin-blackout transition writes a catalog event in the same tx.
// Payloads carry identifiers and classification only: no title, no reason text (pii-guard, spec 5.1).
const uuid = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

describe("#360 RF-078 work task events", () => {
  test("operations.work_task.created.v1 parses the payload the PQRS task insert emits", () => {
    const parsed = parseDomainEvent("operations.work_task.created.v1", {
      work_task_id: other,
      coproperty_id: uuid,
      status: "todo",
      actor: "user-1",
    });
    expect(parsed.known).toBe(true);
  });

  test("operations.work_task.created.v1 rejects the task title, which may hold personal data", () => {
    expect(() =>
      parseDomainEvent("operations.work_task.created.v1", {
        work_task_id: other,
        coproperty_id: uuid,
        status: "todo",
        actor: "user-1",
        title: "Atender PQRS radicado 2026-0001",
      }),
    ).toThrow();
  });

  test("operations.work_task.status_changed.v1 parses from and to status", () => {
    const parsed = parseDomainEvent("operations.work_task.status_changed.v1", {
      work_task_id: other,
      coproperty_id: uuid,
      from_status: "todo",
      to_status: "in_progress",
      actor: "user-1",
    });
    expect(parsed.known).toBe(true);
  });

  test("operations.work_task.status_changed.v1 rejects an assignee field, which is not in the event", () => {
    expect(() =>
      parseDomainEvent("operations.work_task.status_changed.v1", {
        work_task_id: other,
        coproperty_id: uuid,
        from_status: "todo",
        to_status: "in_progress",
        actor: "user-1",
        assignee_user_id: "user-2",
      }),
    ).toThrow();
  });
});

describe("#360 RF-078 reservation blackout events", () => {
  test("operations.reservation_blackout.created.v1 parses the admin blackout payload", () => {
    const parsed = parseDomainEvent("operations.reservation_blackout.created.v1", {
      blackout_id: other,
      coproperty_id: uuid,
      common_area_id: "area-bbq",
      starts_at: "2026-12-20T14:00:00.000Z",
      ends_at: "2026-12-20T16:00:00.000Z",
      actor: "user-1",
    });
    expect(parsed.known).toBe(true);
  });

  test("operations.reservation_blackout.created.v1 rejects the reason text, which is free text", () => {
    expect(() =>
      parseDomainEvent("operations.reservation_blackout.created.v1", {
        blackout_id: other,
        coproperty_id: uuid,
        common_area_id: "area-bbq",
        starts_at: "2026-12-20T14:00:00.000Z",
        ends_at: "2026-12-20T16:00:00.000Z",
        actor: "user-1",
        reason: "Mantenimiento preventivo",
      }),
    ).toThrow();
  });

  test("operations.reservation_blackout.removed.v1 parses the removal payload", () => {
    const parsed = parseDomainEvent("operations.reservation_blackout.removed.v1", {
      blackout_id: other,
      coproperty_id: uuid,
      common_area_id: "area-bbq",
      actor: "user-1",
    });
    expect(parsed.known).toBe(true);
  });
});
