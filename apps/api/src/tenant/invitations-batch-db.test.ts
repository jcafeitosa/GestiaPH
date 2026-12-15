// RF-117 (#389): batch invitations by unit over HTTP (production path, dev auth off, child process like
// invitations.test.ts). The admin invites whole units at once; each person's role comes from their active
// unit_membership. Gated on TEST_DATABASE_URL.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { hashInvitationToken } from "./invitations.ts";
import { ownerInsertCoproperties, ownerInsertManagementCompanies, ownerLinkActive, ownerTx } from "./owner-write.ts";
import { membershipInvitations, memberships, persons, session, unitMemberships, units, user } from "../db/schema.ts";

const apiRoot = resolve(import.meta.dir, "../..");
const appModule = resolve(import.meta.dir, "../app.ts");
const authModule = resolve(import.meta.dir, "../auth/auth.ts");

const suffix = crypto.randomUUID().slice(0, 8);
const mcId = crypto.randomUUID();
const coId = crypto.randomUUID();
const adminId = `adm-${suffix}`;
const memberId = `mem-${suffix}`;
const adminEmail = `${adminId}@test.local`;
const memberEmail = `${memberId}@test.local`;
const residenteEmail = `residente-${suffix}@test.local`;
const ownerEmail = `propietario-${suffix}@test.local`;
const pendingEmail = `pendiente-${suffix}@test.local`;

const unitIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];

const childPreamble = `
const { auth } = await import(${JSON.stringify(authModule)});
const { createApp } = await import(${JSON.stringify(appModule)});
auth.api.getSession = async ({ headers }) => {
  const id = headers.get("x-test-user");
  if (!id) return null;
  return {
    user: { id, email: headers.get("x-test-email"), emailVerified: headers.get("x-test-verified") === "1" },
    session: { id: "s-" + id, token: "s-" + id },
  };
};
const app = createApp();
`;

async function runChild(script: string): Promise<string> {
	const env: Record<string, string> = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (value !== undefined && key !== "GESTIAPH_E0_DEV_AUTH" && key !== "NODE_ENV" && key !== "APP_ENV") env[key] = value;
	}
	env.NODE_ENV = "test";
	env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://gestiaph:x@127.0.0.1:1/gestiaph";
	const proc = Bun.spawn([process.execPath, "-e", childPreamble + script], {
		cwd: apiRoot,
		env,
		stdout: "pipe",
		stderr: "pipe",
	});
	const [stdout, stderr, exitCode] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	expect(stderr).toBe("");
	expect(exitCode).toBe(0);
	return stdout;
}

function callScript(user: string, email: string): string {
	return `
const res = await app.handle(new Request("http://localhost/v1/memberships/invitations/batch-by-unit", {
  method: "POST",
  headers: { "content-type": "application/json", "x-test-user": ${JSON.stringify(user)}, "x-test-email": ${JSON.stringify(email)}, "x-test-verified": "1", "x-coproperty-id": ${JSON.stringify(coId)} },
  body: JSON.stringify({ unit_ids: ${JSON.stringify(unitIds)} }),
}));
console.log(JSON.stringify({ status: res.status, body: await res.json() }));
`;
}

type BatchBody = {
	results: { unit_id: string; email: string | null; role: string; outcome: string; reason?: string }[];
	summary: { invited: number; skipped: number; failed: number };
};

describe.skipIf(!process.env.TEST_DATABASE_URL)("batch invitations by unit (RF-117, production path)", () => {
	beforeAll(async () => {
		const now = new Date();
		await ownerTx(coId, (tx) =>
			tx.insert(user).values([
				{ id: adminId, name: "Admin lote", email: adminEmail, emailVerified: true, createdAt: now, updatedAt: now },
				{ id: memberId, name: "Miembro lote", email: memberEmail, emailVerified: true, createdAt: now, updatedAt: now },
			]),
		);
		await ownerTx(coId, (tx) =>
			tx.insert(session).values(
				[adminId, memberId].map((id) => ({
					id: `s-${id}`,
					token: `s-${id}`,
					userId: id,
					expiresAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
					createdAt: now,
					updatedAt: now,
				})),
			),
		);
		await ownerInsertManagementCompanies({ id: mcId, legalName: "Batch test" });
		await ownerInsertCoproperties([{ id: coId, managementCompanyId: mcId, displayName: "Conjunto Lote", countryCode: "CO" }]);
		await ownerLinkActive(coId, mcId);
		await ownerTx(coId, (tx) =>
			tx.insert(memberships).values([
				{ userId: adminId, copropertyId: coId, managementCompanyId: mcId, roles: ["admin_ph"] },
				{ userId: memberId, copropertyId: coId, managementCompanyId: mcId, roles: ["copropietario"] },
			]),
		);
		const unitRow = (id: string, unitCode: string) => ({
			id,
			copropertyId: coId,
			countryCode: "CO",
			unitCode,
			unitType: "apartamento",
			kindCode: "apartamento",
		});
		await ownerTx(coId, (tx) =>
			tx.insert(units).values([
				unitRow(unitIds[0] as string, "101"),
				unitRow(unitIds[1] as string, "102"),
				unitRow(unitIds[2] as string, "103"),
				unitRow(unitIds[3] as string, "104"),
				unitRow(unitIds[4] as string, "105"),
			]),
		);
		type PersonRow = { unit: number; name: string; email: string | null; role: string; userId?: string };
		const people: PersonRow[] = [
			{ unit: 0, name: "Residente Uno", email: residenteEmail, role: "residente" },
			{ unit: 1, name: "Propietario Dos", email: ownerEmail, role: "copropietario" },
			{ unit: 2, name: "Sin Correo", email: null, role: "residente" },
			{ unit: 3, name: "Ya Miembro", email: memberEmail, role: "copropietario", userId: memberId },
			{ unit: 4, name: "Ya Invitado", email: pendingEmail, role: "residente" },
		];
		const personIds: string[] = [];
		await ownerTx(coId, async (tx) => {
			for (const [i, person] of people.entries()) {
				const id = crypto.randomUUID();
				personIds.push(id);
				await tx.insert(persons).values({
					id,
					copropertyId: coId,
					countryCode: "CO",
					documentType: "CC",
					documentNumber: ` lote-${suffix}-${i}`,
					userId: person.userId ?? null,
					fullName: person.name,
					email: person.email,
				});
				await tx.insert(unitMemberships).values({
					unitId: unitIds[person.unit] as string,
					personId: id,
					copropertyId: coId,
					role: person.role,
					validFrom: "2026-01-01",
				});
			}
		});
		// The fifth person already has a live pending invitation.
		await ownerTx(coId, (tx) =>
			tx.insert(membershipInvitations).values({
				copropertyId: coId,
				managementCompanyId: mcId,
				email: pendingEmail,
				roles: ["residente"],
				tokenHash: hashInvitationToken(randomBytes(32).toString("base64url")),
				expiresAt: new Date(Date.now() + 60 * 60 * 1000),
				createdBy: adminId,
			}),
		);
	});

	afterAll(async () => {
		await ownerTx(coId, (tx) => tx.delete(user).where(eq(user.id, adminId)));
		await ownerTx(coId, (tx) => tx.delete(user).where(eq(user.id, memberId)));
	});

	test("the batch invites by unit with the membership role and skips the rest per item", async () => {
		const stdout = await runChild(callScript(adminId, adminEmail));
		const { status, body } = JSON.parse(stdout) as { status: number; body: BatchBody };
		expect(status).toBe(200);
		expect(body.summary).toEqual({ invited: 2, skipped: 3, failed: 0 });
		const byEmail = new Map(body.results.map((r) => [r.email, r]));
		expect(byEmail.get(residenteEmail)).toMatchObject({ role: "residente", outcome: "invited" });
		expect(byEmail.get(ownerEmail)).toMatchObject({ role: "copropietario", outcome: "invited" });
		expect(body.results.find((r) => r.reason === "no_email")).toMatchObject({ email: null, outcome: "skipped" });
		expect(byEmail.get(memberEmail)).toMatchObject({ outcome: "skipped", reason: "already_member" });
		expect(byEmail.get(pendingEmail)).toMatchObject({ outcome: "skipped", reason: "invitation_pending" });
		// Tokens never leave in the batch response.
		expect(JSON.stringify(body)).not.toContain("invitation_token");

		const rows = await ownerTx(coId, (tx) =>
			tx.select().from(membershipInvitations).where(eq(membershipInvitations.copropertyId, coId)),
		);
		const pending = rows.filter((r) => r.status === "pending");
		expect(pending.map((r) => r.email).sort()).toEqual([ownerEmail, pendingEmail, residenteEmail].sort());
		expect(pending.find((r) => r.email === ownerEmail)?.roles).toEqual(["copropietario"]);
		expect(pending.find((r) => r.email === residenteEmail)?.roles).toEqual(["residente"]);
	});

	test("a second run invites nobody new, and a non-admin is refused", async () => {
		const again = JSON.parse(await runChild(callScript(adminId, adminEmail))) as { status: number; body: BatchBody };
		expect(again.status).toBe(200);
		expect(again.body.summary).toEqual({ invited: 0, skipped: 5, failed: 0 });

		const forbidden = JSON.parse(await runChild(callScript(memberId, memberEmail))) as { status: number };
		expect(forbidden.status).toBe(403);
	});
});
