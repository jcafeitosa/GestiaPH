import { sql } from "drizzle-orm";
import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { assertVendorSealKeyring } from "./modules/procurement/vendor-bid-seal-keys.ts";
import { closePool, db } from "./db/client.ts";
import { assertApiDatabaseRole } from "./db/role-guard.ts";
import { createShutdown, installShutdownHandlers } from "./shutdown.ts";
import { logInfo } from "./observability/logger.ts";
import { installProcessErrorHandlers } from "./observability/process-errors.ts";

// Registered before anything can fail at boot, so every fatal fault leaves a structured line. The drain is wired
// below, once the shutdown sequence exists; until then a fault exits at once.
let faultDrain: (() => Promise<unknown>) | undefined;
installProcessErrorHandlers(process, (code) => process.exit(code), () => faultDrain?.() ?? Promise.resolve());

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

app.listen({ port, hostname: "0.0.0.0" });

const shutdownDeps = {
  stopServer: () => app.stop(),
  closePool,
  log: (message: string) => logInfo("shutdown", { detail: message }),
  timeoutMs: shutdownTimeoutMs,
};

installShutdownHandlers(createShutdown({ ...shutdownDeps, exit: (code) => process.exit(code) }), process);
// An unhandled rejection drains the same way, but the exit code is decided by the fault handler (always 1).
faultDrain = () => createShutdown({ ...shutdownDeps, exit: () => {} })("unhandledRejection");

logInfo("api_listening", { port });
