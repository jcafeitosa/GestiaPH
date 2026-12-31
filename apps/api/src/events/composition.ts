// Composition root of the outbox relay (ADR-020/024). Until now relayPendingTenants and
// registerWifiEventHandlers existed but nothing called them: events accumulated unpublished and
// no consumer ever ran in production. This module wires every consumer into one registry and
// owns the polling loop. It is OFF unless OUTBOX_RELAY_ENABLED=true. When on, events with no
// consumer are HELD unpublished by default (parseUnhandledMode): enabling the relay delivers to
// registered consumers without discarding the backlog. Discarding unhandled events requires the
// explicit operator choice OUTBOX_RELAY_UNHANDLED=publish. Held types are logged every pass so
// the missing consumers stay visible until they land (or a DLQ replaces holding). Requires RELAY_DATABASE_URL (gestiaph_relay: list 0091, fetch/mark 0145).
import { env } from "../env.ts";
import { registerWifiEventHandlers } from "../modules/wifi/event-handlers.ts";
import { logError, logInfo } from "../observability/logger.ts";
import { relayPendingTenants } from "./event-store-outbox.ts";
import { defaultNotificationDeps, registerNotificationConsumers } from "./notification-consumer.ts";
import { registerReservationNotificationConsumers } from "./reservation-notification-consumer.ts";
import { HandlerRegistry, parseUnhandledMode } from "./outbox-relay.ts";

export function buildEventRegistry(): HandlerRegistry {
  const registry = new HandlerRegistry();
  registerWifiEventHandlers(registry);
  registerNotificationConsumers(registry);
  registerReservationNotificationConsumers(registry, defaultNotificationDeps());
  return registry;
}

export type RelayLoop = { stop: () => Promise<void> };

export type RelayLoopDeps = {
  pass: () => Promise<{ published: number; failed: unknown[]; heldBack: number; unhandledTypes: string[]; tenants: number }>;
  intervalMs: number;
  log: (event: string, fields?: Record<string, unknown>) => void;
  logFailure: (event: string, fields?: Record<string, unknown>, cause?: unknown) => void;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (timer: never) => void;
};

/** Polling loop: one pass at a time (a slow pass never overlaps the next), stop waits for it. */
export function startRelayLoop(deps: RelayLoopDeps): RelayLoop {
  const setTimer = deps.setTimer ?? setTimeout;
  const clearTimer = (deps.clearTimer ?? clearTimeout) as (timer: unknown) => void;
  let stopped = false;
  let timer: unknown;
  let inFlight: Promise<void> | undefined;

  const tick = () => {
    if (stopped) return;
    inFlight = (async () => {
      try {
        const result = await deps.pass();
        if (result.published > 0 || result.failed.length > 0 || result.heldBack > 0) {
          deps.log("outbox_relay_pass", {
            published: result.published, failed: result.failed.length,
            held_back: result.heldBack, unhandled_types: result.unhandledTypes, tenants: result.tenants,
          });
        }
      } catch (err) {
        // A failed pass leaves rows unpublished; the next pass retries (at-least-once).
        deps.logFailure("outbox_relay_pass_failed", {}, err);
      } finally {
        inFlight = undefined;
        if (!stopped) timer = setTimer(tick, deps.intervalMs);
      }
    })();
  };
  timer = setTimer(tick, 0);
  return {
    stop: async () => {
      stopped = true;
      if (timer !== undefined) clearTimer(timer);
      await inFlight;
    },
  };
}

/** Starts the relay when enabled; returns null (and logs why) when it is not. */
export function startOutboxRelayFromEnv(): RelayLoop | null {
  if (!env.OUTBOX_RELAY.ENABLED) {
    logInfo("outbox_relay_disabled", { hint: "set OUTBOX_RELAY_ENABLED=true after the backlog decision" });
    return null;
  }
  if (!env.RELAY_DATABASE_URL) {
    logError("outbox_relay_not_configured", { missing: "RELAY_DATABASE_URL" });
    return null;
  }
  const registry = buildEventRegistry();
  const unhandled = parseUnhandledMode(env.OUTBOX_RELAY.UNHANDLED);
  logInfo("outbox_relay_started", { interval_ms: env.OUTBOX_RELAY.INTERVAL_MS, unhandled });
  return startRelayLoop({
    pass: () => relayPendingTenants(registry, { unhandled }),
    intervalMs: env.OUTBOX_RELAY.INTERVAL_MS,
    log: logInfo,
    logFailure: logError,
  });
}
