// Applies the db/migrations journal through the Bun SQL driver (no pg/postgres dependency).
// Target: MIGRATE_DATABASE_URL (the table owner), whatever NODE_ENV is (never TEST_DATABASE_URL or DATABASE_URL). Needs no HTTP variable.
import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { env } from "../env.ts";

const target = new URL(env.MIGRATE_DATABASE_URL);
const client = new SQL({ url: env.MIGRATE_DATABASE_URL, max: 1 });

try {
  await migrate(drizzle({ client }), { migrationsFolder: "./db/migrations" });
} finally {
  await client.close();
}
console.log(`migrations applied to ${target.host}${target.pathname}`);
