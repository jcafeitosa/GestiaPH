import { sql } from "drizzle-orm";
import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { db } from "./db/client.ts";
import { assertApiDatabaseRole } from "./db/role-guard.ts";

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();

// A superuser or BYPASSRLS role skips FORCE RLS: production refuses to boot as one (G-TENANT).
await assertApiDatabaseRole({
  run: async (statement) => (await db.execute(sql.raw(statement))) as unknown as { unsafe: boolean | null }[],
  nodeEnv: env.NODE_ENV,
});

const port = env.PORT;

const app = createApp();

app.listen({ port, hostname: "0.0.0.0" });

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);