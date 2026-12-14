// M74 intake, first slice: domain events -> Web Push. No new table: recipients come from
// memberships/unit_membership, subscriptions from push_subscription, idempotency from
// processed_event (claim before send: a crash after the claim loses the push, never duplicates
// it; the in-app notice remains the source of truth). SAC (D21) records the conversation when
// that module lands; this consumer only transports, it never opens a side channel with content:
// the push body is generic es-CO and carries no announcement title/body (lock-screen privacy).
import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { parseDomainEvent } from "@gestiaph/contracts/events";
import { evaluateOutboundContact } from "../comms/contact-window.ts";
import { announcement, memberships, persons, processedEvent, pushSubscriptions, unitMemberships } from "../db/schema.ts";
import { logInfo } from "../observability/logger.ts";
import type { PushMessage, PushProvider, PushSubscriptionInput } from "../push/push-rules.ts";
import { loadVapidConfig, WebPushProvider } from "../push/web-push-provider.ts";
import {
  ensureNotificationRequest,
  recordDeliveryAttempts,
  usersOptedOut,
  type DeliveryAttemptInput,
  type NotificationRequestInput,
} from "../modules/communications/store.ts";
import { withTenantContext } from "../tenant/rls.ts";
import type { HandlerRegistry, OutboxEvent } from "./outbox-relay.ts";

export const NOTICE_CONSUMER = "m74.push.notice";
export const POLL_CONSUMER = "m74.push.poll";

/** Roles that receive a conjunto-wide notice. platform_operator never does: it is not a resident. */
export const NOTICE_ROLES = [
  "director", "admin_ph", "accountant", "presidente_consejo", "consejero", "tesorero_consejo",
  "secretario_consejo", "revisor_fiscal", "porteria", "staff", "residente", "copropietario",
] as const;
/** Polls are for the people who can answer them, not for porteria/staff on duty. */
export const POLL_ROLES = [
  "director", "admin_ph", "presidente_consejo", "consejero", "tesorero_consejo",
  "secretario_consejo", "revisor_fiscal", "residente", "copropietario",
] as const;

export type SubscriptionRow = PushSubscriptionInput & { id: string; userId: string };

export interface NotificationDeps {
  /** Null = push not configured in this environment (claim + skip, in-app still works). */
  provider: PushProvider | null;
  now: () => Date;
  /** Claims (consumer,event) in processed_event under the event's tenant. False = already handled. */
  claim: (copropertyId: string, consumer: string, eventId: string) => Promise<boolean>;
  /** Writes the notification intent (idempotent by dedupe key); created=false on a re-delivery. */
  ensureNotificationRequest: (
    copropertyId: string,
    input: NotificationRequestInput,
  ) => Promise<{ id: string; created: boolean }>;
  /** Persists per-recipient/channel attempts, ignoring repeats on (channel, provider_ref). */
  recordDeliveryAttempts: (copropertyId: string, rows: DeliveryAttemptInput[]) => Promise<number>;
  /** User ids that opted out of a channel and category (contact_preference). */
  optedOutUsers: (
    copropertyId: string,
    channel: "push",
    category: "operativa",
    userIds: string[],
  ) => Promise<Set<string>>;
  loadAnnouncement: (copropertyId: string, announcementId: string) => Promise<{
    layer: string; crisisCategory: string | null; createdBy: string;
    audience: { kind: string; unitId?: string; tower?: string };
  } | null>;
  /** User ids of the coproperty holding any of `roles`. Tenant scope comes from the event only. */
  usersWithRoles: (copropertyId: string, roles: readonly string[]) => Promise<string[]>;
  /** User ids linked to active unit memberships of one unit (audience unidad). */
  usersOfUnit: (copropertyId: string, unitId: string) => Promise<string[]>;
  subscriptionsOf: (copropertyId: string, userIds: string[]) => Promise<SubscriptionRow[]>;
  deleteSubscription: (copropertyId: string, id: string) => Promise<void>;
  log: (event: string, fields?: Record<string, unknown>) => void;
}

/** Thrown when the contact window is closed: the relay holds the stream and retries next pass. */
export class ContactWindowClosedError extends Error {
  constructor(readonly nextAllowedAt: Date) {
    super(`contact window closed until ${nextAllowedAt.toISOString()}`);
    this.name = "ContactWindowClosedError";
  }
}

export type PushOutcome = { sub: SubscriptionRow; delivered: boolean; gone: boolean };

async function deliver(
  deps: NotificationDeps,
  copropertyId: string,
  subs: SubscriptionRow[],
  message: PushMessage,
): Promise<{ sent: number; gone: number; skipped: "push_not_configured" | null; outcomes: PushOutcome[] }> {
  if (!deps.provider) return { sent: 0, gone: 0, skipped: "push_not_configured" as const, outcomes: [] };
  let sent = 0, gone = 0;
  const outcomes: PushOutcome[] = [];
  for (const sub of subs) {
    const result = await deps.provider.send(sub, message);
    outcomes.push({ sub, delivered: result.delivered, gone: result.gone });
    if (result.delivered) sent += 1;
    if (result.gone) { gone += 1; await deps.deleteSubscription(copropertyId, sub.id); }
  }
  return { sent, gone, skipped: null, outcomes };
}

export async function onNoticePublished(event: OutboxEvent, deps: NotificationDeps): Promise<void> {
  const parsed = parseDomainEvent(event.type, event.payload);
  if (!parsed.known || parsed.type !== "communications.notice.published.v1") return;
  const payload = parsed.payload as { announcement_id: string };
  const row = await deps.loadAnnouncement(event.copropertyId, payload.announcement_id);
  if (!row) { deps.log("m74_notice_missing", { coproperty_id: event.copropertyId }); return; }

  // US-5: the urgente layer asks for high-priority push (PushMessage.priority; web push urgency=high). Crisis
  // already bypasses the contact window (PA-75) and stays high priority too.
  const urgent = row.layer === "urgente";
  const crisis = row.layer === "crisis" && row.crisisCategory === "physical_safety";
  const decision = evaluateOutboundContact({
    at: deps.now(),
    purpose: crisis ? "emergency" : "operational",
    crisis: crisis
      ? { category: "physical_safety", onDutyAdminId: row.createdBy, reason: "crisis notice published in app" }
      : undefined,
  });
  if (!decision.allowed) throw new ContactWindowClosedError(decision.nextAllowedAt);

  // #563: the notification request is written before any delivery. Its dedupe key is unique per
  // coproperty, so a re-delivered event finds the stored request and stops (no second notification).
  const request = await deps.ensureNotificationRequest(event.copropertyId, {
    countryCode: event.countryCode,
    category: "operativa",
    dedupeKey: `${event.type}:${payload.announcement_id}`,
    sourceEventId: event.eventId,
    announcementId: payload.announcement_id,
  });
  if (!request.created) return;

  if (!(await deps.claim(event.copropertyId, NOTICE_CONSUMER, event.eventId))) return;

  let userIds: string[];
  if (row.audience.kind === "conjunto") userIds = await deps.usersWithRoles(event.copropertyId, NOTICE_ROLES);
  else if (row.audience.kind === "unidad" && row.audience.unitId)
    userIds = await deps.usersOfUnit(event.copropertyId, row.audience.unitId);
  else {
    // torre: unit has no tower column (spatial node only) — cannot resolve recipients safely yet.
    deps.log("m74_notice_audience_unresolved", { coproperty_id: event.copropertyId, kind: row.audience.kind });
    return;
  }
  const recipients = [...new Set(userIds)];

  // #561: in-app reaches every recipient of the request; push is attempted per subscription and
  // skips people who opted out of push (RN-4: in-app stays the official channel).
  const attempts: DeliveryAttemptInput[] = recipients.map((userId) => ({
    countryCode: event.countryCode,
    requestId: request.id,
    recipientId: userId,
    channel: "in-app",
    status: "delivered",
    providerRef: `in-app:${request.id}:${userId}`,
  }));

  const optedOut = await deps.optedOutUsers(event.copropertyId, "push", "operativa", recipients);
  const pushUsers = recipients.filter((userId) => !optedOut.has(userId));
  const subs = await deps.subscriptionsOf(event.copropertyId, pushUsers);
  const result = await deliver(deps, event.copropertyId, subs, {
    title: crisis ? "Aviso urgente de tu conjunto" : "Nuevo aviso en tu conjunto",
    body: "Ábrelo en la aplicación para ver el detalle.",
    priority: urgent || crisis ? "high" : "normal",
  });
  for (const sub of subs) {
    const outcome = result.outcomes.find((o) => o.sub.id === sub.id);
    attempts.push({
      countryCode: event.countryCode,
      requestId: request.id,
      recipientId: sub.userId,
      channel: "push",
      // No provider configured: the push is queued, never reported as sent.
      status: outcome ? (outcome.delivered ? "sent" : "failed") : "queued",
      providerRef: `push:${request.id}:${sub.id}`,
    });
  }
  const written = await deps.recordDeliveryAttempts(event.copropertyId, attempts);
  deps.log("m74_notice_push", {
    coproperty_id: event.copropertyId,
    recipients: subs.length,
    sent: result.sent,
    gone: result.gone,
    skipped: result.skipped,
    in_app: recipients.length,
    attempts: written,
  });
}

export async function onPollEvent(event: OutboxEvent, deps: NotificationDeps): Promise<void> {
  const parsed = parseDomainEvent(event.type, event.payload);
  if (!parsed.known || (parsed.type !== "poll.poll.published.v1" && parsed.type !== "poll.poll.closed.v1")) return;
  const decision = evaluateOutboundContact({ at: deps.now(), purpose: "operational" });
  if (!decision.allowed) throw new ContactWindowClosedError(decision.nextAllowedAt);
  if (!(await deps.claim(event.copropertyId, POLL_CONSUMER, event.eventId))) return;
  const userIds = await deps.usersWithRoles(event.copropertyId, POLL_ROLES);
  const subs = await deps.subscriptionsOf(event.copropertyId, [...new Set(userIds)]);
  const published = parsed.type === "poll.poll.published.v1";
  const result = await deliver(deps, event.copropertyId, subs, {
    title: published ? "Nueva encuesta en tu conjunto" : "Encuesta cerrada en tu conjunto",
    body: published ? "Tu opinión cuenta: respóndela en la aplicación." : "Ya puedes ver los resultados en la aplicación.",
  });
  deps.log("m74_poll_push", {
    coproperty_id: event.copropertyId,
    recipients: subs.length,
    sent: result.sent,
    gone: result.gone,
    skipped: result.skipped,
  });
}

/** System actor, like the relay: no membership matches it, RLS still scopes every query to the event tenant. */
function consumerScope(copropertyId: string) {
  return { userId: "m74-notification-consumer", copropertyId, managementCompanyId: "", roles: [] };
}

export function defaultNotificationDeps(): NotificationDeps {
  const config = loadVapidConfig();
  return {
    provider: config ? new WebPushProvider(config) : null,
    now: () => new Date(),
    log: (event, fields) => logInfo(event, fields),
    claim: (copropertyId, consumer, eventId) =>
      withTenantContext(consumerScope(copropertyId), async (tx) => {
        const rows = await tx.insert(processedEvent)
          .values({ consumer, eventId, copropertyId })
          .onConflictDoNothing({ target: [processedEvent.consumer, processedEvent.eventId] })
          .returning({ eventId: processedEvent.eventId });
        return rows.length === 1;
      }),
    ensureNotificationRequest: (copropertyId, input) =>
      ensureNotificationRequest(consumerScope(copropertyId), input, new Date()),
    recordDeliveryAttempts: (copropertyId, rows) =>
      recordDeliveryAttempts(consumerScope(copropertyId), rows, new Date()),
    optedOutUsers: (copropertyId, channel, category, userIds) =>
      usersOptedOut(consumerScope(copropertyId), channel, category, userIds),
    loadAnnouncement: (copropertyId, announcementId) =>
      withTenantContext(consumerScope(copropertyId), async (tx) => {
        const [row] = await tx.select().from(announcement)
          .where(and(eq(announcement.copropertyId, copropertyId), eq(announcement.id, announcementId)));
        if (!row) return null;
        return {
          layer: row.layer, crisisCategory: row.crisisCategory, createdBy: row.createdBy,
          audience: row.audience as { kind: string; unitId?: string; tower?: string },
        };
      }),
    usersWithRoles: (copropertyId, roles) =>
      withTenantContext(consumerScope(copropertyId), async (tx) => {
        const rows = await tx.select({ userId: memberships.userId, roles: memberships.roles }).from(memberships)
          .where(eq(memberships.copropertyId, copropertyId));
        return rows.filter((r) => r.roles.some((role) => roles.includes(role))).map((r) => r.userId);
      }),
    usersOfUnit: (copropertyId, unitId) =>
      withTenantContext(consumerScope(copropertyId), async (tx) => {
        const today = new Date().toISOString().slice(0, 10);
        const rows = await tx.select({ userId: persons.userId }).from(unitMemberships)
          .innerJoin(persons, and(eq(persons.id, unitMemberships.personId), eq(persons.copropertyId, copropertyId)))
          .where(and(
            eq(unitMemberships.copropertyId, copropertyId), eq(unitMemberships.unitId, unitId),
            or(isNull(unitMemberships.validTo), gte(unitMemberships.validTo, today)),
          ));
        return rows.map((r) => r.userId).filter((id): id is string => id !== null);
      }),
    subscriptionsOf: (copropertyId, userIds) =>
      userIds.length === 0 ? Promise.resolve([]) : withTenantContext(consumerScope(copropertyId), (tx) =>
        tx.select({
          id: pushSubscriptions.id, userId: pushSubscriptions.userId,
          endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth,
        }).from(pushSubscriptions).where(and(
          eq(pushSubscriptions.copropertyId, copropertyId), inArray(pushSubscriptions.userId, userIds),
        ))),
    deleteSubscription: (copropertyId, id) =>
      withTenantContext(consumerScope(copropertyId), async (tx) => {
        await tx.delete(pushSubscriptions)
          .where(and(eq(pushSubscriptions.copropertyId, copropertyId), eq(pushSubscriptions.id, id)));
      }),
  };
}

export function registerNotificationConsumers(registry: HandlerRegistry, deps: NotificationDeps = defaultNotificationDeps()): void {
  registry.register("communications.notice.published.v1", NOTICE_CONSUMER, (e) => onNoticePublished(e, deps));
  registry.register("poll.poll.published.v1", POLL_CONSUMER, (e) => onPollEvent(e, deps));
  registry.register("poll.poll.closed.v1", `${POLL_CONSUMER}.closed`, (e) => onPollEvent(e, deps));
}

