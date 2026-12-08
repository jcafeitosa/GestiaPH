import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { env } from "../env.ts";

const client = new SQL({
  url: env.DATABASE_URL,
  max: 10,
  idleTimeout: 30,
});

export const db = drizzle({ client });

export async function closePool(): Promise<void> {
  await client.close();
}
