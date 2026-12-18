// Demo seed registry. Run: bun run --cwd apps/api seed (needs SEED_DEV_PASSWORD, NODE_ENV=development or test).
// Idempotent: every step uses stable ids or onConflictDoNothing, so a rerun changes nothing.
//
// Rule: each module owns one file under modules/ and registers it in SEED_STEPS below. A PR that adds or changes a
// module's tables or screens also updates that module's seed file (see AGENTS.md, "Seed de demonstração").
import "./context.ts"; // guards first: a refused run never touches the database
import { seedApprovalFixtures } from "../../modules/governance/fixture-store.ts";
import { seedSignatureFixtures } from "../../modules/signatures/fixture-store.ts";
import { seedOperationsFixtures } from "../../modules/operations/fixture-store.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { db } from "../client.ts";
import { CO_A, CO_B, CO_C, DEMO_PASSWORD, MC_A, MC_B } from "./context.ts";
import { seedAgentOs } from "./modules/agent-os.ts";
import { seedAi } from "./modules/ai.ts";
import { seedAssembly } from "./modules/assembly.ts";
import { seedAttendance } from "./modules/attendance.ts";
import { seedCarteraPorteria } from "./modules/cartera-porteria.ts";
import { seedCommunications } from "./modules/communications.ts";
import { seedFiscal } from "./modules/fiscal.ts";
import { seedIntranet } from "./modules/intranet.ts";
import { seedMemberships } from "./modules/memberships.ts";
import { seedMoves } from "./modules/moves.ts";
import { seedParcel } from "./modules/parcel.ts";
import { seedPatrimonio } from "./modules/patrimonio.ts";
import { seedPlataforma } from "./modules/plataforma.ts";
import { seedSaasMeteringAndRetencao } from "./modules/saas.ts";
import { seedPolls } from "./modules/polls.ts";
import { seedPqrs } from "./modules/pqrs.ts";
import { seedProveedores } from "./modules/proveedores.ts";
import { seedResidents } from "./modules/residents.ts";
import { seedRetention } from "./modules/retention.ts";
import { seedSeguros } from "./modules/seguros.ts";
import { seedSpatial } from "./modules/spatial.ts";
import { seedTenants } from "./modules/tenants.ts";
import { seedWorkforce } from "./modules/workforce.ts";
import { seedUserPreferences } from "./modules/user-preferences.ts";
import { type DemoUsers, seedUsers } from "./modules/users.ts";
import { seedVisitor } from "./modules/visitor.ts";

type SeedStep = {
	name: string;
	run: (ctx: { users: DemoUsers }) => Promise<void>;
};

// Order matters: tenants, then users, then the rows that reference them.
const SEED_STEPS: SeedStep[] = [
	{ name: "tenants", run: () => seedTenants() },
	{ name: "retention", run: () => seedRetention() },
	{
		name: "users",
		run: async (ctx) => void Object.assign(ctx.users, await seedUsers()),
	},
	{ name: "memberships", run: ({ users }) => seedMemberships(users) },
	{ name: "user-preferences", run: ({ users }) => seedUserPreferences(users) },
	{ name: "residents", run: ({ users }) => seedResidents(users) },
	{ name: "cartera-porteria", run: ({ users }) => seedCarteraPorteria(users) },
	{ name: "visitor", run: ({ users }) => seedVisitor(users) },
	{ name: "M7-acesso-visitante", run: () => seedM7AcessoVisitante() },
	{ name: "intranet", run: () => seedIntranet(users) },
	{ name: "workforce", run: () => seedWorkforce() },
	{ name: "attendance", run: ({ users }) => seedAttendance(users) },
	{ name: "proveedores", run: ({ users }) => seedProveedores(users) },
	{ name: "spatial", run: () => seedSpatial() },
	{ name: "polls", run: () => seedPolls() },
	{ name: "assembly", run: () => seedAssembly() },
	{ name: "patrimonio", run: ({ users }) => seedPatrimonio(users) },
	{ name: "seguros", run: ({ users }) => seedSeguros(users) },
	{ name: "fiscal", run: () => seedFiscal() },
	{ name: "moves", run: ({ users }) => seedMoves(users) },
	{ name: "ai", run: () => seedAi() },
	{ name: "agent-os", run: () => seedAgentOs() },
	{ name: "plataforma", run: ({ users }) => seedPlataforma(users) },
	{ name: "saas-metering-retencao", run: () => seedSaasMeteringAndRetencao() },
	// Module fixtures already on main; they keep their own coproperty and are not moved here.
	{
		name: "operations",
		run: () =>
			db.transaction((tx) => seedOperationsFixtures(tx, DEV_COPROPERTY_A)),
	},
	{ name: "parcel", run: () => seedParcel() },
	{ name: "pqrs", run: () => seedPqrs() },
	{ name: "communications", run: ({ users }) => seedCommunications(users) },
	{
		name: "governance",
		run: () =>
			db.transaction(async (tx) => {
				await seedApprovalFixtures(tx, DEV_COPROPERTY_A);
				await seedSignatureFixtures(tx, DEV_COPROPERTY_A);
			}),
	},
];

const users = {} as DemoUsers;
for (const step of SEED_STEPS) {
	await step.run({ users });
	console.log(`seed: ${step.name} ok`);
}

console.log(
	JSON.stringify(
		{
			demoPasswordSource: "SEED_DEV_PASSWORD",
			administradoras: { a: MC_A, b: MC_B },
			coproperties: { a: CO_A, b: CO_B, c: CO_C },
			users: Object.fromEntries(Object.entries(users).map(([k, v]) => [k, v])),
			note: `Demo users sign in with the SEED_DEV_PASSWORD value (length ${DEMO_PASSWORD.length}); the value is never printed.`,
		},
		null,
		2,
	),
);
process.exit(0);
