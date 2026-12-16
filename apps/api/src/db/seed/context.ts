// Shared context for the demo seed. Every seed module imports from here. Nothing else reads the seed environment.
// Import order matters: this file runs the guards first, so a refused run never touches the database.
import { DEV_NODE_ENVS, env } from "../../env.ts";
import { markDevSeedProcess } from "../../tenant/owner-write.ts";
import {
	type PlatformOwnerConfig,
	resolvePlatformOwner,
} from "./platform-owner-config.ts";

if (DEV_NODE_ENVS[env.NODE_ENV] !== true) {
	throw new Error(
		`seed.ts solo corre con NODE_ENV=development o test (actual: ${env.NODE_ENV})`,
	);
}

const envPassword = env.SEED_DEV_PASSWORD;
if (!envPassword || envPassword.length < 12) {
	throw new Error("SEED_DEV_PASSWORD is required (>= 12 chars)");
}

// Owner helpers (tenant/owner-write.ts) run only from tests and this seed (CISO condition, 2026-12-11).
markDevSeedProcess();

/** Password for every demo user. Comes from SEED_DEV_PASSWORD only; never written in code. */
export const DEMO_PASSWORD: string = envPassword;

/** Optional platform owner from PLATFORM_OWNER_EMAIL and PLATFORM_OWNER_PASSWORD. Checked here, before any write, so a partial setup stops the run cleanly. */
export const PLATFORM_OWNER: PlatformOwnerConfig = resolvePlatformOwner({
	PLATFORM_OWNER_EMAIL: process.env.PLATFORM_OWNER_EMAIL,
	PLATFORM_OWNER_PASSWORD: process.env.PLATFORM_OWNER_PASSWORD,
});

// Stable ids live in roster.ts (pure, importable by tests); re-exported here for the seed modules.
export { CO_A, CO_B, CO_C, CO_D, MC_A, MC_B } from "./roster.ts";

export type SeedSummary = Record<string, unknown>;
