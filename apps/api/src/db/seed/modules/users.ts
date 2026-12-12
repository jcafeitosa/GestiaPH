// Demo users: one per role and tenant, so every role can log in and see its own dashboard. Idempotent.
// Also the optional platform owner (PLATFORM_OWNER_EMAIL + PLATFORM_OWNER_PASSWORD, read from the local .env, never committed).
import { eq } from "drizzle-orm";
import { auth } from "../../../auth/auth.ts";
import { db } from "../../client.ts";
import { platformRoleGrants, user } from "../../schema.ts";
import {
	CO_A,
	CO_B,
	CO_C,
	CO_D,
	DEMO_PASSWORD,
	MC_A,
	MC_B,
	PLATFORM_OWNER,
} from "../context.ts";
import { PLATFORM_OWNER_NAME } from "../platform-owner-config.ts";

export type DemoUserKey =
	| "copropietarioA"
	| "copropietarioB"
	| "staffA"
	| "accountantA"
	| "adminA"
	| "porteriaA"
	| "residenteA"
	| "adminC"
	| "copropietarioC"
	| "copropietarioSuspendido"
	| "owner";

export type DemoUsers = Record<DemoUserKey, string>;

/** Membership a demo user holds: the role list and the coproperty and administradora it belongs to. */
export type DemoMembership = {
	key: DemoUserKey;
	copropertyId: string;
	managementCompanyId: string;
	roles: string[];
};

export const DEMO_MEMBERSHIPS: DemoMembership[] = [
	{
		key: "copropietarioA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
	{
		key: "copropietarioB",
		copropertyId: CO_B,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
	{
		key: "staffA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["staff"],
	},
	{
		key: "accountantA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["accountant"],
	},
	{
		key: "adminA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["admin_ph"],
	},
	{
		key: "porteriaA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["porteria"],
	},
	{
		key: "residenteA",
		copropertyId: CO_A,
		managementCompanyId: MC_A,
		roles: ["residente"],
	},
	{
		key: "adminC",
		copropertyId: CO_C,
		managementCompanyId: MC_B,
		roles: ["admin_ph"],
	},
	{
		key: "copropietarioC",
		copropertyId: CO_C,
		managementCompanyId: MC_B,
		roles: ["copropietario"],
	},
	{
		// Único vínculo de este usuario: la copropiedad tiene el vínculo SUSPENDIDO (memberships.ts).
		key: "copropietarioSuspendido",
		copropertyId: CO_D,
		managementCompanyId: MC_A,
		roles: ["copropietario"],
	},
];

// Email per key. The .local domain never delivers mail; the seed verifies these accounts itself.
const EMAILS: Record<
	Exclude<DemoUserKey, "owner">,
	{ email: string; name: string }
> = {
	copropietarioA: { email: "dev-a@gestiaph.local", name: "Dev A" },
	copropietarioB: { email: "dev-b@gestiaph.local", name: "Dev B" },
	staffA: { email: "dev-staff@gestiaph.local", name: "Dev Personal" },
	accountantA: { email: "dev-accountant@gestiaph.local", name: "Dev Contador" },
	adminA: { email: "dev-admin@gestiaph.local", name: "Dev Administrador" },
	porteriaA: { email: "dev-porteria@gestiaph.local", name: "Dev Portería" },
	residenteA: { email: "dev-residente@gestiaph.local", name: "Dev Residente" },
	adminC: {
		email: "dev-admin-norte@gestiaph.local",
		name: "Dev Administradora Norte",
	},
	copropietarioC: { email: "dev-c@gestiaph.local", name: "Dev C" },
	copropietarioSuspendido: {
		email: "dev-vinculo-suspendido@gestiaph.local",
		name: "Dev Vínculo Suspendido",
	},
};

async function ensureUser(
	email: string,
	name: string,
	pass: string,
): Promise<string> {
	const [existing] = await db
		.select({ id: user.id })
		.from(user)
		.where(eq(user.email, email));
	const id =
		existing?.id ??
		(await auth.api.signUpEmail({ body: { email, password: pass, name } })).user
			.id;
	// Sign-up leaves the account unverified (RN-7 / D-3); the demo seed verifies its own users.
	await db.update(user).set({ emailVerified: true }).where(eq(user.id, id));
	return id;
}

export async function seedUsers(): Promise<DemoUsers> {
	const ids = {} as DemoUsers;
	for (const key of Object.keys(EMAILS) as Exclude<DemoUserKey, "owner">[]) {
		ids[key] = await ensureUser(
			EMAILS[key].email,
			EMAILS[key].name,
			DEMO_PASSWORD,
		);
	}

	// Optional platform owner: platform_operator grant (global) plus admin_ph in copropiedad A (see memberships module).
	// The configuration was validated in context.ts before any write; not configured means no owner.
	if (PLATFORM_OWNER.status === "ready") {
		ids.owner = await ensureUser(
			PLATFORM_OWNER.email,
			PLATFORM_OWNER_NAME,
			PLATFORM_OWNER.password,
		);
		await db
			.insert(platformRoleGrants)
			.values({ userId: ids.owner, role: "platform_operator" })
			.onConflictDoNothing();
	}
	return ids;
}
