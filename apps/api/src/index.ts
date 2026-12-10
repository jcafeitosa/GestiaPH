import { assertServerEnv, env } from "./env.ts";
import { createApp } from "./app.ts";
import { assertVendorSealKeyring } from "./modules/procurement/vendor-bid-seal-keys.ts";

// The HTTP server needs its production variables; migrate, seed and drizzle-kit do not (see env.ts).
assertServerEnv();
// M43 sealed bids: the master keys must match the key-check registry before the server accepts requests (CISO M3 §2).
await assertVendorSealKeyring();

const port = env.PORT;

const app = createApp();

app.listen({ port, hostname: "0.0.0.0" });

console.log(`gestiaph-api listening on 0.0.0.0:${port}`);