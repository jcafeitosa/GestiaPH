import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { env } from "../env.ts";

// Under NODE_ENV=test the suites must only touch TEST_DATABASE_URL. Without it the module still loads, so suites
// that never query the database run without the variable; the first query fails with TEST_URL_MISSING.
const TEST_URL_MISSING = "NODE_ENV=test requires TEST_DATABASE_URL";

function missingTestUrl(): never {
  throw new Error(TEST_URL_MISSING);
}

// Stand-in for the pool when NODE_ENV=test has no TEST_DATABASE_URL. drizzle calls only these methods on the client,
// so nothing connects and the first query rejects.
const unconfiguredClient = {
  unsafe: missingTestUrl,
  begin: missingTestUrl,
  savepoint: missingTestUrl,
  close: async () => {},
};

function createClient(): SQL {
  if (env.NODE_ENV !== "test") return new SQL({ url: env.DATABASE_URL, max: 10, idleTimeout: 30 });
  if (!env.TEST_DATABASE_URL) return unconfiguredClient as unknown as SQL; // partial stand-in, see unconfiguredClient
  return new SQL({ url: env.TEST_DATABASE_URL, max: 10, idleTimeout: 30 });
}

const client = createClient();

export const db = drizzle({ client });

export async function closePool(): Promise<void> {
  await client.close();
}
