// Local development: API (bun --hot) + web (Vite HMR) in one command.
// Reads the root .env without printing values, points the API at the
// local Postgres/MQTT published by compose (127.0.0.1) and at the Vite origin.
import { readFileSync, existsSync, writeFileSync, chmodSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = resolve(root, ".env");

function readEnvFile(path) {
  const out = {};
  if (!existsSync(path)) return out;
  for (const raw of readFileSync(path, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const fileEnv = readEnvFile(envFile);
if (!fileEnv.DATABASE_URL) {
  console.error("bun run dev: DATABASE_URL ausente no .env da raiz. Copie .env.example e preencha.");
  process.exit(1);
}

// Superuser roles bypass RLS even under FORCE, so local dev must connect as the non-superuser owner.
const superuserNames = new Set(["postgres", fileEnv.POSTGRES_USER || "gestiaph"]);
const dbUser = decodeURIComponent(new URL(fileEnv.DATABASE_URL).username || "");
if (superuserNames.has(dbUser)) {
  console.warn(
    `bun run dev: AVISO: DATABASE_URL conecta como "${dbUser}" (superusuário). A RLS não se aplica neste login; use gestiaph_owner.`,
  );
}

const WEB_DEV_ORIGIN = "http://localhost:5173";
const API_PORT = fileEnv.API_PORT || "3000";

const apiEnv = {
  ...fileEnv,
  // Compose publishes the database on the host; the API runs outside Docker, so `db` becomes localhost.
  DATABASE_URL: fileEnv.DATABASE_URL.replace("@db:", "@127.0.0.1:"),
  // Migrations run as the table owner (MIGRATE_DATABASE_URL). Locally it defaults to the same database URL.
  MIGRATE_DATABASE_URL: (fileEnv.MIGRATE_DATABASE_URL || fileEnv.DATABASE_URL).replace("@db:", "@127.0.0.1:"),
  MQTT_BROKER: (fileEnv.MQTT_BROKER || "").replace("//mqtt:", "//127.0.0.1:"),
  APP_ENV: "development",
  // Local only: the bid-seal keyring fails closed without a key. This opt-in is refused outside development/test by the API.
  ...(fileEnv.VENDOR_BID_SEAL_KEY ? {} : { VENDOR_BID_SEAL_ALLOW_DEV_KEY: "1" }),
  PORT: API_PORT,
  BETTER_AUTH_URL: WEB_DEV_ORIGIN,
  WEB_ORIGIN: WEB_DEV_ORIGIN,
  PUBLIC_APP_URL: WEB_DEV_ORIGIN,
  API_PUBLIC_URL: `http://localhost:${API_PORT}`,
};

const webEnv = { ...process.env, VITE_API_URL: `http://127.0.0.1:${API_PORT}` };

// Local MQTT dev client, provisioned once via infra/mqtt/provision-agent.sh (ACL deny-by-default, gestiaph/<coproperty>/#).
// The password goes to infra/mqtt/secrets/ (git-ignored, mode 600). Needs Docker; skipped with a warning if unavailable.
const MQTT_DEV_AGENT = "gestiaph-dev";
const MQTT_DEV_COPROPERTY = "00000000-0000-4000-8000-000000000d30";
function ensureMqttDevAgent() {
  const acl = resolve(root, "infra/mqtt/secrets/acl");
  if (existsSync(acl) && readFileSync(acl, "utf8").split("\n").includes(`user ${MQTT_DEV_AGENT}`)) return;
  const result = spawnSync("bash", ["infra/mqtt/provision-agent.sh", MQTT_DEV_AGENT, MQTT_DEV_COPROPERTY], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    console.warn("bun run dev: MQTT dev agent não provisionado (Docker disponível?):", (result.stderr || "").trim());
    return;
  }
  const password = /senha \(exibida uma vez\): (.+)/.exec(result.stdout ?? "")?.[1]?.trim();
  if (password) {
    const file = resolve(root, `infra/mqtt/secrets/${MQTT_DEV_AGENT}.password`);
    writeFileSync(file, password + "\n", { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  // Mosquitto reads passwd and acl at startup, so the broker restarts to load the new agent.
  spawnSync("docker", ["compose", "restart", "mqtt"], { cwd: root, stdio: "ignore" });
  console.log(`bun run dev: agente MQTT de dev "${MQTT_DEV_AGENT}" provisionado; senha em infra/mqtt/secrets/${MQTT_DEV_AGENT}.password`);
}
ensureMqttDevAgent();

// Apply pending migrations before the API starts (same guard as the compose `migrate` service).
const migrate = spawnSync("bun", ["src/db/migrate.ts"], {
  cwd: resolve(root, "apps/api"),
  env: { ...process.env, ...apiEnv },
  stdio: "inherit",
});
if (migrate.status !== 0) {
  console.error("bun run dev: migrações falharam; o servidor não foi iniciado.");
  process.exit(migrate.status ?? 1);
}

const children = [
  spawn("bun", ["--hot", "--env-file=" + envFile, "src/index.ts"], {
    cwd: resolve(root, "apps/api"),
    env: { ...process.env, ...apiEnv },
    stdio: ["ignore", "inherit", "inherit"],
  }),
  spawn("bun", ["run", "dev", "--", "--host", "localhost", "--strictPort"], {
    cwd: resolve(root, "apps/web"),
    env: webEnv,
    stdio: ["ignore", "inherit", "inherit"],
  }),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill("SIGTERM");
  process.exit(code ?? 0);
}
for (const child of children) {
  child.on("exit", (code) => stop(code));
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
