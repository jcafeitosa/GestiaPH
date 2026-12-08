// Applies db/migrations journal through the Bun SQL driver (no pg/postgres dependency).
import { migrate } from "drizzle-orm/bun-sql/migrator";
import { closePool, db } from "./client.ts";

await migrate(db, { migrationsFolder: "./db/migrations" });
await closePool();
console.log("migrations applied");
