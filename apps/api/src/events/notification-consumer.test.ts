import { describe, expect, test } from "bun:test";
import {
  ContactWindowClosedError, NOTICE_ROLES, onNoticePublished, onPollEvent, POLL_ROLES,
  type NotificationDeps, type SubscriptionRow,
} from "./notification-consumer.ts";
import type { OutboxEvent } from "./outbox-relay.ts";

const CO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ANN = "11111111-1111-4111-8111-111111111111";
// Monday 2026-12-14 10:00 Bogota = 15:00 UTC, inside the contact window.
const IN_WINDOW = new Date("2026-12-14T15:00:00Z");
// Sunday 2026-12-13 10:00 Bogota: outside the window.
const SUNDAY = new Date("2026-12-13T15:00:00Z");

function ev(type: string, payload: unknown, copropertyId = CO_A): OutboxEvent {
  return {
    seq: 1n, eventId: "22222222-2222-4222-8222-222222222222", copropertyId, countryCode: "CO",
    streamId: `announcement:${ANN}`, streamVersion: 1, type, payload,
    occurredAt: IN_WINDOW, correlationId: null,
  };
}
const noticePayload = { announcement_id: ANN, layer: "informativo", audience_kind: "conjunto", published_at: IN_WINDOW.toISOString() };

function deps(overrides: Partial<NotificationDeps> = {}) {
  const calls: Array<[string, ...unknown[]]> = [];
  const sent: Array<{ sub: SubscriptionRow; title: string }> = [];
  const base: NotificationDeps = {
    provider: { name: "web-push" as const, send: async (sub, message) => { sent.push({ sub: sub as SubscriptionRow, title: message.title }); return { delivered: true, gone: false }; } } as NotificationDeps["provider"],
    now: () => IN_WINDOW,
    claim: async (co, consumer) => { calls.push(["claim", co, consumer]); return true; },
    ensureNotificationRequest: async (co, input) => {
      calls.push(["ensureNotificationRequest", co, input]);
      return { id: "req-1", created: true };
    },
    recordDeliveryAttempts: async (co, rows) => {
      calls.push(["recordDeliveryAttempts", co, rows]);
      return rows.length;
    },
    optedOutUsers: async (co, channel, category, users) => {
      calls.push(["optedOutUsers", co, channel, category, users]);
      return new Set();
    },
    loadAnnouncement: async (co) => { calls.push(["loadAnnouncement", co]); return { layer: "informativo", crisisCategory: null, createdBy: "admin-1", audience: { kind: "conjunto" } }; },
    usersWithRoles: async (co, roles) => { calls.push(["usersWithRoles", co, roles]); return ["res-1", "res-1", "admin-1"]; },
    usersOfUnit: async (co, unit) => { calls.push(["usersOfUnit", co, unit]); return ["res-9"]; },
    subscriptionsOf: async (co, users) => {
      calls.push(["subscriptionsOf", co, users]);
      return users.map((userId, i) => ({ id: `sub-${i}`, userId, endpoint: "https://push.example/x", p256dh: "k", auth: "a" }));
    },
    deleteSubscription: async () => {},
    log: () => {},
    ...overrides,
  };
  return { deps: base, calls, sent };
}

describe("notice push consumer (M74 slice)", () => {
  test("cross-tenant: every dependency is scoped to the event coproperty, never another", async () => {
    const { deps: d, calls, sent } = deps();
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload, CO_B), d);
    expect(calls.length).toBeGreaterThan(0);
    for (const [, co] of calls) expect(co).toBe(CO_B);
    expect(sent).toHaveLength(2); // duplicate user id deduplicated
  });

  test("cross-role: conjunto notice excludes platform_operator; poll excludes porteria/staff", async () => {
    expect(NOTICE_ROLES).not.toContain("platform_operator" as never);
    expect(POLL_ROLES).not.toContain("porteria" as never);
    expect(POLL_ROLES).not.toContain("staff" as never);
    const { deps: d, calls } = deps();
    await onPollEvent(ev("poll.poll.published.v1", { poll_id: ANN, option_count: 3 }), d);
    const rolesCall = calls.find(([name]) => name === "usersWithRoles");
    expect(rolesCall?.[2]).toEqual(POLL_ROLES);
  });

  test("unidad audience resolves only that unit's users", async () => {
    const { deps: d, calls, sent } = deps({
      loadAnnouncement: async () => ({ layer: "informativo", crisisCategory: null, createdBy: "a", audience: { kind: "unidad", unitId: ANN } }),
    });
    await onNoticePublished(ev("communications.notice.published.v1", { ...noticePayload, audience_kind: "unidad" }), d);
    expect(calls.some(([name]) => name === "usersOfUnit")).toBe(true);
    expect(calls.some(([name]) => name === "usersWithRoles")).toBe(false);
    expect(sent).toHaveLength(1);
  });

  test("outside contact window: throws before claiming, so the relay retries later", async () => {
    const { deps: d, calls } = deps({ now: () => SUNDAY });
    await expect(onNoticePublished(ev("communications.notice.published.v1", noticePayload), d))
      .rejects.toBeInstanceOf(ContactWindowClosedError);
    expect(calls.some(([name]) => name === "claim")).toBe(false);
  });

  test("crisis physical_safety bypasses the window on Sunday", async () => {
    const { deps: d, sent } = deps({
      now: () => SUNDAY,
      loadAnnouncement: async () => ({ layer: "crisis", crisisCategory: "physical_safety", createdBy: "admin-1", audience: { kind: "conjunto" } }),
    });
    await onNoticePublished(ev("communications.notice.published.v1", { ...noticePayload, layer: "crisis" }), d);
    expect(sent[0]?.title).toContain("urgente");
  });

  test("urgente layer pushes high priority; informativo pushes normal (US-5)", async () => {
    async function priorityOf(layer: string) {
      const messages: Array<{ priority?: string }> = [];
      const { deps: d } = deps({
        provider: {
          name: "web-push" as const,
          send: async (_sub: unknown, message: { priority?: string }) => {
            messages.push(message);
            return { delivered: true, gone: false };
          },
        } as NotificationDeps["provider"],
        loadAnnouncement: async () => ({ layer, crisisCategory: null, createdBy: "admin-1", audience: { kind: "conjunto" } }),
      });
      await onNoticePublished(ev("communications.notice.published.v1", { ...noticePayload, layer }), d);
      return messages[0]?.priority;
    }
    expect(await priorityOf("urgente")).toBe("high");
    expect(await priorityOf("informativo")).toBe("normal");
  });

  test("already processed event sends nothing (idempotent under at-least-once)", async () => {
    const { deps: d, sent } = deps({ claim: async () => false });
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    expect(sent).toHaveLength(0);
  });

  test("gone subscription is deleted in the event tenant", async () => {
    const deleted: Array<[string, string]> = [];
    const { deps: d } = deps({
      provider: { name: "web-push" as const, send: async () => ({ delivered: false, gone: true }) } as NotificationDeps["provider"],
      deleteSubscription: async (co, id) => { deleted.push([co, id]); },
    });
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    expect(deleted.length).toBe(2);
    for (const [co] of deleted) expect(co).toBe(CO_A);
  });

  test("#563: writes the notification request before resolving recipients and records per-channel attempts", async () => {
    const { deps: d, calls } = deps();
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    const names = calls.map(([name]) => name);
    expect(names.indexOf("ensureNotificationRequest")).toBeGreaterThan(-1);
    expect(names.indexOf("ensureNotificationRequest")).toBeLessThan(names.indexOf("subscriptionsOf"));

    const requestCall = calls.find(([name]) => name === "ensureNotificationRequest");
    expect(requestCall?.[2]).toMatchObject({
      category: "operativa",
      dedupeKey: `communications.notice.published.v1:${ANN}`,
      announcementId: ANN,
    });

    const rows = calls.find(([name]) => name === "recordDeliveryAttempts")?.[2] as Array<{
      channel: string; recipientId: string; status: string; providerRef: string;
    }>;
    // In-app reaches both unique recipients (the duplicated res-1 is written once).
    expect(rows.filter((r) => r.channel === "in-app").map((r) => r.recipientId).sort()).toEqual(["admin-1", "res-1"]);
    expect(rows.filter((r) => r.channel === "in-app").every((r) => r.status === "delivered")).toBe(true);
    // Push: one attempt per subscription, all sent by the stub provider.
    const push = rows.filter((r) => r.channel === "push");
    expect(push).toHaveLength(2);
    expect(push.every((r) => r.status === "sent")).toBe(true);
    expect(new Set(push.map((r) => r.providerRef)).size).toBe(2);
  });

  test("#563: a re-delivered event (request already stored) delivers nothing", async () => {
    const { deps: d, calls, sent } = deps({
      ensureNotificationRequest: async () => ({ id: "req-1", created: false }),
    });
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    expect(sent).toHaveLength(0);
    expect(calls.some(([name]) => name === "subscriptionsOf")).toBe(false);
    expect(calls.some(([name]) => name === "recordDeliveryAttempts")).toBe(false);
  });

  test("#559 RN-4: a push opt-out removes that user's subscriptions but keeps the in-app attempt", async () => {
    const { deps: d, calls, sent } = deps({ optedOutUsers: async () => new Set(["res-1"]) });
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    const subsCall = calls.find(([name]) => name === "subscriptionsOf");
    expect(subsCall?.[2]).toEqual(["admin-1"]);
    expect(sent).toHaveLength(1);
    const rows = calls.find(([name]) => name === "recordDeliveryAttempts")?.[2] as Array<{ channel: string; recipientId: string }>;
    expect(rows.filter((r) => r.channel === "in-app").map((r) => r.recipientId).sort()).toEqual(["admin-1", "res-1"]);
    expect(rows.filter((r) => r.channel === "push").map((r) => r.recipientId)).toEqual(["admin-1"]);
  });

  test("#561: without a push provider the push attempts stay queued, never sent", async () => {
    const { deps: d, calls } = deps({ provider: null });
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), d);
    const rows = calls.find(([name]) => name === "recordDeliveryAttempts")?.[2] as Array<{ channel: string; status: string }>;
    expect(rows.filter((r) => r.channel === "push").every((r) => r.status === "queued")).toBe(true);
  });

  test("an unresolved torre audience logs and delivers nothing", async () => {
    const { deps: d, calls } = deps({
      loadAnnouncement: async () => ({ layer: "informativo", crisisCategory: null, createdBy: "a", audience: { kind: "torre", tower: "T1" } }),
    });
    const logged: string[] = [];
    await onNoticePublished(ev("communications.notice.published.v1", noticePayload), {
      ...d,
      log: (event) => { logged.push(event); },
    });
    expect(logged).toContain("m74_notice_audience_unresolved");
    expect(calls.some(([name]) => name === "subscriptionsOf")).toBe(false);
    expect(calls.some(([name]) => name === "recordDeliveryAttempts")).toBe(false);
  });
});
