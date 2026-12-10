import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { closePool } from "./db/client.ts";
import { createShutdown, installShutdownHandlers } from "./shutdown.ts";

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();

const port = env.PORT;
// Read at boot so an invalid SHUTDOWN_TIMEOUT_MS stops the process before it starts listening.
const shutdownTimeoutMs = env.SHUTDOWN_TIMEOUT_MS;

const app = createApp();

app.listen({ port, hostname: "0.0.0.0" });

installShutdownHandlers(
  createShutdown({
    stopServer: () => app.stop(),
    closePool,
    exit: (code) => process.exit(code),
    log: (message) => console.log(message),
    timeoutMs: shutdownTimeoutMs,
  }),
  process,
);

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);
