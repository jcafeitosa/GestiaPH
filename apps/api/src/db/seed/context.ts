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

// Stable ids: re-running the seed hits the same rows (idempotent).
/** Administradora A (tenant A: copropiedades A and B). */
export const MC_A = "11111111-1111-4111-8111-111111111111";
/** Administradora B (tenant B: copropiedad C). */
export const MC_B = "44444444-4444-4444-8444-444444444444";
export const CO_A = "22222222-2222-4222-8222-222222222222";
export const CO_B = "33333333-3333-4333-8333-333333333333";
export const CO_C = "55555555-5555-4555-8555-555555555555";
/** Copropiedad de la administradora A con vínculo SUSPENDIDO: muestra el estado del vínculo en la sesión (#598). */
export const CO_D = "66666666-6666-4666-8666-666666666666";

export type SeedSummary = Record<string, unknown>;
