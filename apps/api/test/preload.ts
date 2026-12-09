// Unit tests import modules that read these values at load time, but they never connect to
// the database or sign tokens with them. Values set by the environment take precedence.
// The RLS suite is gated on TEST_DATABASE_URL, so these placeholders never enable it.
process.env.DATABASE_URL ??= "postgres://unused@127.0.0.1:1/unused";
process.env.BETTER_AUTH_SECRET ??= "unit-test-secret-min-32-characters-long";
process.env.BETTER_AUTH_URL ??= "http://127.0.0.1:3000";
process.env.WEB_ORIGIN ??= "http://localhost:5173";
process.env.PUBLIC_SITE_URL ??= "https://site.test";
process.env.PUBLIC_APP_URL ??= "https://app.test";
