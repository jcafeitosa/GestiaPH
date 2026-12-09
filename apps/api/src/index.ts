import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();

const port = env.PORT;

const app = createApp();

app.listen({ port, hostname: "0.0.0.0" });

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);