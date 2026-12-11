// Local development: API (bun --hot) + web (Vite HMR) in one command.
// Reads the root .env without printing values, points the API at the
// local Postgres/MQTT published by compose (127.0.0.1) and at the Vite origin.
import { readFileSync, existsSync } from "node:fs";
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
