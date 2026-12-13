import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { env } from "../env.ts";
import { isBunTestRuntime } from "./runtime.ts";
import { resolveAuthDatabaseUrl } from "./auth-url.ts";

// Target: DATABASE_URL, always. The only exception is the bun test runtime (flag set by test/preload.ts), which uses
// TEST_DATABASE_URL. NODE_ENV never changes the target.
// Under bun test without TEST_DATABASE_URL the module still loads, so suites that never query the database run without
// the variable; the first query fails with TEST_URL_MISSING. It never falls back to DATABASE_URL.
const TEST_URL_MISSING = "bun test requires TEST_DATABASE_URL";

function missingTestUrl(): never {
  throw new Error(TEST_URL_MISSING);
}

// Stand-in for the pool when bun test has no TEST_DATABASE_URL. drizzle calls only these methods on the client,
// so nothing connects and the first query rejects.
const unconfiguredClient = {
  unsafe: missingTestUrl,
  begin: missingTestUrl,
  savepoint: missingTestUrl,
  close: async () => {},
};

function createClient(): SQL {
  if (!isBunTestRuntime()) return new SQL({ url: env.DATABASE_URL, max: 10, idleTimeout: 30 });
  if (!env.TEST_DATABASE_URL) return unconfiguredClient as unknown as SQL; // partial stand-in, see unconfiguredClient
  return new SQL({ url: env.TEST_DATABASE_URL, max: 10, idleTimeout: 30 });
}

const client = createClient();

export const db = drizzle({ client });

// The relay list connection. It logs in as gestiaph_relay, which can only read event_store_pending_tenant and call
// outbox_list_tenants_with_pending (migration 0091). Under bun test it uses TEST_RELAY_DATABASE_URL.
function relayUrl(): string {
  return isBunTestRuntime() ? env.TEST_RELAY_DATABASE_URL : env.RELAY_DATABASE_URL;
}

function createRelayClient(): SQL {
  const url = relayUrl();
  if (!url) {
    const missing = () => {
      throw new Error("RELAY_DATABASE_URL is not set: the relay cannot list pending tenants");
    };
    return { unsafe: missing, begin: missing, savepoint: missing, close: async () => {} } as unknown as SQL;
  }
  return new SQL({ url, max: 2, idleTimeout: 30 });
}

const relayClient = createRelayClient();

export const relayDb = drizzle({ client: relayClient });

// Identity pool (gestiaph_auth). Resolved lazily: a missing URL fails on first use with the resolver's message, and
// never falls back to DATABASE_URL.
function createAuthClient(): SQL {
  let url: string;
  try {
    url = resolveAuthDatabaseUrl({
      testRuntime: isBunTestRuntime(),
      authUrl: env.AUTH_DATABASE_URL,
      testAuthUrl: env.TEST_AUTH_DATABASE_URL,
    });
  } catch (error) {
    const missing = () => {
      throw error;
    };
    return { unsafe: missing, begin: missing, savepoint: missing, close: async () => {} } as unknown as SQL;
  }
  return new SQL({ url, max: 10, idleTimeout: 30 });
}

const authClient = createAuthClient();

export const authDb = drizzle({ client: authClient });

export async function closePool(): Promise<void> {
  await Promise.all([client.close(), relayClient.close(), authClient.close()]);
}
