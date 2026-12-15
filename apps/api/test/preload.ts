// Unit tests import modules that read these values at load time. Values set by the environment take precedence,
// except GESTIAPH_E0_DEV_AUTH, which is forced on: the suites call the API with x-dev-user-id.
// Suites that need the flag off run in a child process (see tenant/dev-auth.test.ts).
// Marks the bun test runtime: db/client.ts then uses TEST_DATABASE_URL only (see src/db/runtime.ts).
import { markBunTestRuntime } from "../src/db/runtime.ts";

markBunTestRuntime();
process.env.GESTIAPH_E0_DEV_AUTH = "1";
// The M43 sealed-bid suites use the development master key. It is opt-in (vendor-bid-seal.ts), never implied by NODE_ENV.
process.env.VENDOR_BID_SEAL_ALLOW_DEV_KEY ??= "1";
// The RLS suites are gated on TEST_DATABASE_URL and connect through DATABASE_URL (src/db/client.ts),
// so DATABASE_URL falls back to TEST_DATABASE_URL. Without TEST_DATABASE_URL the placeholder never connects.
process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "postgres://unused@127.0.0.1:1/unused";
process.env.BETTER_AUTH_SECRET ??= "unit-test-secret-min-32-characters-long";
process.env.BETTER_AUTH_URL ??= "http://127.0.0.1:3000";
process.env.WEB_ORIGIN ??= "http://localhost:5173";
process.env.PUBLIC_SITE_URL ??= "https://site.test";
process.env.PUBLIC_APP_URL ??= "https://app.test";
// Synthetic master key for the visitor document envelope (M3). Never a real key; production reads the env var.
process.env.PORTERIA_DOC_MASTER_KEY ??= Buffer.alloc(32, 7).toString("base64");
// Synthetic audit-chain key for the suites that write audit_log (M34). Never a real key; production reads the env var.
process.env.AUDIT_CHAIN_HMAC_KEY ??= Buffer.alloc(32, 11).toString("base64");

// CI jobs that exist to run the isolation suites set REQUIRE_DB / REQUIRE_MQTT. Without these guards a missing service
// turns describe.skipIf(...) into a silent skip and the job goes green with the tenant tests never run.
function requireEnv(flag: string, name: string): void {
  if (process.env[flag] === "1" && !process.env[name]) {
    throw new Error(`${flag}=1 but ${name} is not set: the isolation suites would be skipped silently`);
  }
}
requireEnv("REQUIRE_DB", "TEST_DATABASE_URL");
requireEnv("REQUIRE_MQTT", "MQTT_TEST_HOST");
