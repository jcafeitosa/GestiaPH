// Optional platform owner for the demo seed. Both values come from the local .env, never from code:
// PLATFORM_OWNER_EMAIL and PLATFORM_OWNER_PASSWORD. Both unset means no owner (no default). One set without the other,
// or an invalid value, is refused before anything is written. Errors never echo the values.
// Pure, so the rules are unit-tested.
export const PLATFORM_OWNER_MIN_PASSWORD = 12;
export const PLATFORM_OWNER_NAME = "Owner GestiaPH";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PlatformOwnerConfig =
	| { status: "not_configured" }
	| { status: "ready"; email: string; password: string };

export function resolvePlatformOwner(source: {
	PLATFORM_OWNER_EMAIL?: string | undefined;
	PLATFORM_OWNER_PASSWORD?: string | undefined;
}): PlatformOwnerConfig {
	const email = source.PLATFORM_OWNER_EMAIL?.trim() ?? "";
	const password = source.PLATFORM_OWNER_PASSWORD?.trim() ?? "";
	if (!email && !password) return { status: "not_configured" };
	if (!email || !password) {
		throw new Error(
			"PLATFORM_OWNER_EMAIL and PLATFORM_OWNER_PASSWORD must be set together",
		);
	}
	if (!EMAIL_SHAPE.test(email)) {
		throw new Error("PLATFORM_OWNER_EMAIL is not a valid e-mail address");
	}
	if (password.length < PLATFORM_OWNER_MIN_PASSWORD) {
		throw new Error(
			`PLATFORM_OWNER_PASSWORD must be at least ${PLATFORM_OWNER_MIN_PASSWORD} characters`,
		);
	}
	return { status: "ready", email, password };
}
