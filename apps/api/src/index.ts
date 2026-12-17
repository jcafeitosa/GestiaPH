import { sql } from "drizzle-orm";
import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { assertVendorSealKeyring } from "./modules/procurement/vendor-bid-seal-keys.ts";
import { assertOpeningGate } from "./modules/procurement/opening-gate.ts";
import { closePool, db } from "./db/client.ts";
import { assertApiDatabaseRole } from "./db/role-guard.ts";
import { createShutdown, installShutdownHandlers } from "./shutdown.ts";
import { logError, logInfo } from "./observability/logger.ts";
import { installProcessErrorHandlers } from "./observability/process-errors.ts";
import { startOutboxRelayFromEnv } from "./events/composition.ts";
import { startAuditCheckpointing } from "./modules/compliance/checkpoint-scheduler.ts";
import { createServer } from "node:net";

let faultDrain: (() => Promise<unknown>) | undefined;
installProcessErrorHandlers(process, (code) => process.exit(code), () => faultDrain?.() ?? Promise.resolve());

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();
// M43 (condition B): production does not enable real bid opening without the daily integrity job host.
assertOpeningGate();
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

// Readiness flips to not-ready the moment shutdown starts, before the listener closes, so
// load balancers stop routing here while in-flight requests drain (see app.ts GET /health).
let draining = false;
const app = createApp({ isDraining: () => draining });
const outboxRelay = startOutboxRelayFromEnv();

// M34-1: signed checkpoints of the audit chain. Off unless AUDIT_CHECKPOINT_URL is set (see checkpoint-scheduler.ts).
// The lister returns no coproperties until the privileged head-listing function is reviewed, so nothing is published yet.
const stopCheckpoints = startAuditCheckpointing(process.env, {
  listCopropertyIds: async () => [],
  runTenant: async () => {
    throw new Error("audit checkpoint runTenant is not configured");
  },
  log: (message) => console.log(message),
});

// Dual-stack: "::" aceita IPv4 (mapeado) e IPv6. A família é sondada antes do bind real, com porta 0: só um
// host sem suporte a IPv6 (EAFNOSUPPORT/EADDRNOTAVAIL) cai para 0.0.0.0, e o motivo é registrado. Conflito de porta
// e outros erros no bind real não são mascarados: o listen lança e o processo não sobe.
function ipv6Usable(): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", (error: NodeJS.ErrnoException) => resolve(!["EAFNOSUPPORT", "EADDRNOTAVAIL"].includes(error.code ?? "")));
    probe.listen(0, "::", () => probe.close(() => resolve(true)));
  });
}
const listenHost = (await ipv6Usable()) ? "::" : "0.0.0.0";
if (listenHost === "0.0.0.0") console.warn("[api] host sem IPv6 utilizável; escutando só em IPv4 (0.0.0.0)");
app.listen({ port, hostname: listenHost });

const shutdownDeps = {
  stopServer: () => {
    draining = true;
    stopCheckpoints();
    return app.stop();
  },
  closePool: async () => { await outboxRelay?.stop(); await closePool(); },
  log: (event: string, fields?: Record<string, unknown>) =>
    event.endsWith("_failed") || event.endsWith("_timeout")
      ? logError(event, fields)
      : logInfo(event, fields),
  timeoutMs: shutdownTimeoutMs,
};

const shutdown = createShutdown({ ...shutdownDeps, exit: (code) => process.exit(code) });
installShutdownHandlers(shutdown, process);
// Fatal faults share the signal shutdown run, but force its result to remain non-zero.
faultDrain = () => shutdown("unhandledRejection", true);

logInfo("api_listening", { port });
