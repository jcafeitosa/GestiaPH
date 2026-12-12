// Entry point for `bun run seed`. The demo seed lives in ./seed/ (registry in ./seed/index.ts, one file per module).
// Requires SEED_DEV_PASSWORD (>= 12 chars) and NODE_ENV=development or test. Idempotent.
import "./seed/index.ts";
