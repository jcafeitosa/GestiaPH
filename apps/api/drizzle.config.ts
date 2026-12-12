import { defineConfig } from "drizzle-kit";
import { env } from "./src/env.ts";

const databaseUrl = env.MIGRATE_DATABASE_URL;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
  verbose: true,
  strict: true,
});
