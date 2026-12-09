// Unit tests import modules that read these values at load time. Values set by the environment take precedence,
// except GESTIAPH_E0_DEV_AUTH, which is forced on: the suites call the API with x-dev-user-id.
// Suites that need the flag off run in a child process (see tenant/dev-auth.test.ts).
// Marks the bun test runtime: db/client.ts then uses TEST_DATABASE_URL only (see src/db/runtime.ts).
import { markBunTestRuntime } from "../src/db/runtime.ts";

markBunTestRuntime();
process.env.GESTIAPH_E0_DEV_AUTH = "1";
process.env.BETTER_AUTH_SECRET ??= "unit-test-secret-min-32-characters-long";
process.env.BETTER_AUTH_URL ??= "http://127.0.0.1:3000";
process.env.WEB_ORIGIN ??= "http://localhost:5173";
process.env.PUBLIC_SITE_URL ??= "https://site.test";
process.env.PUBLIC_APP_URL ??= "https://app.test";
