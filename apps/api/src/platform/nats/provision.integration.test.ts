/**
 * Integration proof against a disposable nats:2.15.3 broker whose configuration was
 * rendered by `renderBrokerConfig` (see `./permissions.ts`). Skipped unless
 * NATS_PROVISION_TEST=1, so the default suite never needs a broker.
 *
 * Required env when enabled:
 * - NATS_TEST_URL (e.g. nats://127.0.0.1:4222)
 * - NATS_TEST_PROVISIONER_PASSWORD_A / _B, NATS_TEST_RUNTIME_PASSWORD_A / _B
 *   matching the passwords rendered into the broker configuration.
 *
 * Proves: provisioning is idempotent, the runtime credential publishes into the
 * provisioned stream, the provisioned durable consumer delivers and acks, and a
 * foreign organization's credential is refused by the broker.
 */

import { describe, expect, test } from "bun:test";
import { jetstream, jetstreamManager } from "@nats-io/jetstream";
import { connect } from "@nats-io/transport-node";
import { buildAgentSubject, organizationStreamName, provisionerUser, runtimeUser } from "./permissions.ts";
import { provisionOrganizationJetStream } from "./provision.ts";

const ORG_A = "3f2b8c1e-9d4a-4b6e-8f10-2a7c5d9e1b30";
const ORG_B = "7a1d0e42-6c3b-4f8a-9e21-5b4d8c2f7a91";
const CONSUMER = "platform";
// Per-organization usernames as rendered by renderBrokerConfig (unique across accounts).
const provisionerAUser = provisionerUser(ORG_A);
const provisionerBUser = provisionerUser(ORG_B);
const runtimeAUser = runtimeUser(ORG_A);
const runtimeBUser = runtimeUser(ORG_B);

const enabled = process.env.NATS_PROVISION_TEST === "1";
const url = process.env.NATS_TEST_URL ?? "nats://127.0.0.1:4222";
const passwords = {
  provisionerA: process.env.NATS_TEST_PROVISIONER_PASSWORD_A ?? "",
  provisionerB: process.env.NATS_TEST_PROVISIONER_PASSWORD_B ?? "",
  runtimeA: process.env.NATS_TEST_RUNTIME_PASSWORD_A ?? "",
  runtimeB: process.env.NATS_TEST_RUNTIME_PASSWORD_B ?? "",
};
if (enabled) {
  for (const [name, value] of Object.entries(passwords)) {
    if (!value) throw new Error(`NATS_TEST_${name.toUpperCase()} is required when NATS_PROVISION_TEST=1`);
  }
}

const enc = {
  encode: (value: string) => new TextEncoder().encode(value),
  decode: (value: Uint8Array) => new TextDecoder().decode(value),
};

function connectAs(organizationId: string, user: string, password: string) {
  return connect({ servers: url, user, pass: password, inboxPrefix: `_INBOX.${organizationId}` });
}

async function fetchOne(organizationId: string, user: string, password: string, stream: string, timeoutMs: number) {
  const nc = await connectAs(organizationId, user, password);
  try {
    const js = jetstream(nc);
    const consumer = await js.consumers.get(stream, CONSUMER);
    const batch = await consumer.fetch({ max_messages: 1, expires: timeoutMs });
    for await (const msg of batch) {
      const payload = enc.decode(msg.data);
      msg.ack();
      return payload;
    }
    return null;
  } finally {
    await nc.close().catch(() => undefined);
  }
}

const run = enabled ? describe : describe.skip;

run("nats provisioning against a disposable broker", () => {
  test("provisioning is idempotent and publish/consume/ack round-trips; foreign org is refused", async () => {
    const streamA = organizationStreamName(ORG_A);
    const subjectA = buildAgentSubject(ORG_A, "session.started");

    const first = await provisionOrganizationJetStream(
      { servers: url, user: provisionerAUser, password: passwords.provisionerA },
      ORG_A,
      { consumers: [CONSUMER] },
    );
    const second = await provisionOrganizationJetStream(
      { servers: url, user: provisionerAUser, password: passwords.provisionerA },
      ORG_A,
      { consumers: [CONSUMER] },
    );
    expect(second).toEqual(first);
    expect(first.streamName).toBe(streamA);
    expect(first.consumers).toEqual([CONSUMER]);

    await provisionOrganizationJetStream(
      { servers: url, user: provisionerBUser, password: passwords.provisionerB },
      ORG_B,
      { consumers: [CONSUMER] },
    );

    // Runtime credential of org A publishes into its provisioned stream.
    const ncA = await connectAs(ORG_A, runtimeAUser, passwords.runtimeA);
    try {
      const jsA = jetstream(ncA);
      const ack = await jsA.publish(subjectA, enc.encode("hello-org-a"), { msgID: "provision-test-1" });
      expect(ack.seq).toBeGreaterThan(0);
    } finally {
      await ncA.close().catch(() => undefined);
    }

    // The provisioned durable consumer delivers the message; ack settles it.
    const received = await fetchOne(ORG_A, runtimeAUser, passwords.runtimeA, streamA, 5000);
    expect(received).toBe("hello-org-a");

    // Org B credential cannot even see org A's stream (separate account).
    const ncBInfo = await connectAs(ORG_B, runtimeBUser, passwords.runtimeB);
    try {
      let refused = false;
      try {
        const jsmB = await jetstreamManager(ncBInfo);
        await jsmB.streams.info(streamA);
      } catch (error) {
        refused = /Permissions Violation/.test(error instanceof Error ? error.message : String(error));
      }
      expect(refused).toBe(true);
    } finally {
      await ncBInfo.close().catch(() => undefined);
    }

    // Org B credential publishing to org A's subject is refused by the broker.
    const ncB = await connectAs(ORG_B, runtimeBUser, passwords.runtimeB);
    try {
      const jsB = jetstream(ncB);
      let rejected = false;
      try {
        await jsB.publish(subjectA, enc.encode("foreign-write"), { msgID: "provision-test-foreign" });
      } catch {
        rejected = true;
      }
      expect(rejected).toBe(true);
    } finally {
      await ncB.close().catch(() => undefined);
    }

    // Nothing foreign landed in org A's stream.
    const leaked = await fetchOne(ORG_A, runtimeAUser, passwords.runtimeA, streamA, 1500).catch(() => null);
    expect(leaked).toBeNull();
  }, 30000);
});
