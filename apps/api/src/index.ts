import { sql } from "drizzle-orm";
import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { assertVendorSealKeyring } from "./modules/procurement/vendor-bid-seal-keys.ts";
import { closePool, db } from "./db/client.ts";
import { assertApiDatabaseRole } from "./db/role-guard.ts";
import { createShutdown, installShutdownHandlers } from "./shutdown.ts";
import { startAuditCheckpointing } from "./modules/compliance/checkpoint-scheduler.ts";

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();
// M43 sealed bids: the master keys must match the key-check registry before the server accepts requests (CISO M3 §2).
await assertVendorSealKeyring();

// A superuser or BYPASSRLS role skips FORCE RLS: production refuses to boot as one (G-TENANT).
await assertApiDatabaseRole({
  run: async (statement) => (await db.execute(sql.raw(statement))) as unknown as { unsafe: boolean | null }[],
  nodeEnv: env.NODE_ENV,
});

const port = env.PORT;
// Read at boot so an invalid SHUTDOWN_TIMEOUT_MS stops the process before it starts listening.
const shutdownTimeoutMs = env.SHUTDOWN_TIMEOUT_MS;

const app = createApp();

// M34-1: signed checkpoints of the audit chain. Off unless AUDIT_CHECKPOINT_URL is set (see checkpoint-scheduler.ts).
// The lister returns no coproperties until the privileged head-listing function is reviewed, so nothing is published yet.
const stopCheckpoints = startAuditCheckpointing(process.env, {
  listCopropertyIds: async () => [],
  runTenant: async () => {
    throw new Error("audit checkpoint runTenant is not configured");
  },
  log: (message) => console.log(message),
});

app.listen({ port, hostname: "0.0.0.0" });


installShutdownHandlers(
  createShutdown({
    stopServer: () => {
      stopCheckpoints();
      return app.stop();
    },
    closePool,
    exit: (code) => process.exit(code),
    log: (message) => console.log(message),
    timeoutMs: shutdownTimeoutMs,
  }),
  process,
);

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);
