/**
 * CLI: bun run nats:provision ORGANIZATION [CONSUMER ...]
 *
 * Creates (or updates) the organization's JetStream stream and durable consumers.
 * Idempotent: safe to run on every deploy and on broker recovery.
 *
 * Environment:
 * - NATS_URL (default nats://localhost:4222)
 * - NATS_PROVISIONER_USER (default: the per-organization provisioner username)
 * - NATS_PROVISIONER_PASSWORD (required)
 *
 * The provisioner credential must belong to the organization's NATS account, as issued
 * from the rendered broker configuration (see ./permissions.ts).
 */

import { provisionerUser } from "./permissions.ts";
import { provisionOrganizationJetStream } from "./provision.ts";

const [organizationId, ...consumers] = process.argv.slice(2);
if (!organizationId) {
  console.error("usage: bun run nats:provision ORGANIZATION [CONSUMER ...]");
  process.exit(2);
}

const password = process.env.NATS_PROVISIONER_PASSWORD;
if (!password) {
  console.error("NATS_PROVISIONER_PASSWORD is required");
  process.exit(2);
}

const result = await provisionOrganizationJetStream(
  {
    servers: process.env.NATS_URL ?? "nats://localhost:4222",
    user: process.env.NATS_PROVISIONER_USER ?? provisionerUser(organizationId),
    password,
  },
  organizationId,
  { consumers },
);

console.log(
  `provisioned stream ${result.streamName} consumers=[${result.consumers.join(",")}]`,
);
