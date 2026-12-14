/**
 * Idempotent JetStream provisioning for one organization's agent stream (ADR-020/ADR-026).
 *
 * Creates (or updates in place) the organization's agent stream capturing the runtime
 * agent-event subjects, and one durable pull consumer per listed name.
 * Running it twice converges to the same stream and consumer configuration: stream and
 * consumer creation go through the JetStream create-or-update API, never delete/recreate.
 *
 * Retention stays at server defaults (limits policy, file storage, single replica):
 * `max_age`/`max_bytes` values depend on the open retention gate G-COMMS-RETENCION.
 * The duplicate window is the ADR-020 default of two minutes. Consumers use explicit
 * acknowledgement with `max_deliver` 8 (ADR-020 section 12 proposal).
 *
 * The caller connects with the per-account `provisioner` credential issued from the
 * rendered broker configuration (see `./permissions.ts`); this module opens and closes
 * its own connection.
 */

import { AckPolicy, DiscardPolicy, RetentionPolicy, StorageType, jetstreamManager } from "@nats-io/jetstream";
import { connect } from "@nats-io/transport-node";
import { assertSafeToken, organizationStreamName } from "./permissions.ts";

export interface ProvisionerConnection {
  readonly servers: string;
  readonly user: string;
  readonly password: string;
}

export interface ProvisionOptions {
  /** Durable consumer names to create. Defaults to none. */
  readonly consumers?: readonly string[];
  /** Max deliveries per message before JetStream gives up. Default 8. */
  readonly maxDeliver?: number;
}

export interface ProvisionResult {
  readonly streamName: string;
  readonly consumers: readonly string[];
}

/** ADR-020 section 3 default duplicate-detection window, in nanoseconds. */
const DUPLICATE_WINDOW_NS = 120 * 1_000_000_000;

export async function provisionOrganizationJetStream(
  connection: ProvisionerConnection,
  organizationId: string,
  options: ProvisionOptions = {},
): Promise<ProvisionResult> {
  const organization = assertSafeToken(organizationId, "organizationId");
  const consumers = (options.consumers ?? []).map((consumer) => assertSafeToken(consumer, "consumer"));
  const streamName = organizationStreamName(organization);

  const nc = await connect({
    servers: connection.servers,
    user: connection.user,
    pass: connection.password,
  });
  try {
    const jsm = await jetstreamManager(nc);

    await jsm.streams.add({
      name: streamName,
      subjects: organizationStreamSubjects(organization),
      retention: RetentionPolicy.Limits,
      storage: StorageType.File,
      num_replicas: 1,
      discard: DiscardPolicy.Old,
      duplicate_window: DUPLICATE_WINDOW_NS,
    });

    for (const consumer of consumers) {
      await jsm.consumers.addOrUpdate(streamName, {
        name: consumer,
        durable_name: consumer,
        ack_policy: AckPolicy.Explicit,
        max_deliver: options.maxDeliver ?? 8,
        filter_subjects: organizationStreamSubjects(organization),
      });
    }

    return { streamName, consumers };
  } finally {
    await nc.close();
  }
}

/** Subject pattern captured by the organization's stream. Exported for tests/callers. */
export function organizationStreamSubjects(organizationId: string): string[] {
  return [`org.${assertSafeToken(organizationId, "organizationId")}.agents.>`];
}

