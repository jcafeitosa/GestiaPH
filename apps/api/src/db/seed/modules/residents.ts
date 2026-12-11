// Units, residents and their unit links for each demo coproperty. Data in español (Colombia). Idempotent: ids are
// derived from the coproperty index and the slot, so a second run hits the same rows.

import { ownerTx } from "../../../tenant/owner-write.ts";
import { persons, unitMemberships, units } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUserKey, DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

// Six apartments per coproperty: three floors, two units each.
const UNIT_CODES = ["101", "102", "201", "202", "301", "302"] as const;

// Owners of the non-user units. Six per coproperty, in order. Names are fictional.
const OWNER_NAMES = [
	"María Fernanda Gómez Ruiz",
	"Carlos Andrés Pérez Londoño",
	"Laura Valentina Ortiz Castaño",
	"Juan Sebastián Martínez Gil",
	"Ana María Rojas Vélez",
	"Diego Alejandro Cardona Osorio",
	"Luisa Fernanda Ramírez Mejía",
	"Andrés Felipe Herrera Duque",
	"Sofía Isabel Morales Restrepo",
	"Mateo Esteban Quintero Ospina",
	"Paula Andrea Giraldo Zapata",
	"Felipe Augusto Vargas Montoya",
	"Camila Alejandra Torres Bedoya",
	"Santiago Hernán Valencia Arango",
	"Daniela Cristina Peña Uribe",
	"Nicolás Eduardo Salazar Gallego",
	"Valentina Lucía Builes Henao",
	"Sebastián David Londoño Ríos",
] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export const unitId = (co: number, i: number) => stableUuid("aa000001", co * 100 + i);
const personId = (co: number, slot: number) =>
	stableUuid("bb000001", co * 100 + slot);
// unit_membership has no natural unique key for these rows, so its id is fixed too: reruns must not duplicate links.
const unitMembershipId = (co: number, slot: number) =>
	stableUuid("cc000001", co * 100 + slot);

// Users who own a unit in their coproperty, by coproperty index and unit index.
const USER_OWNERS: Partial<Record<string, DemoUserKey>> = {
	"0:0": "copropietarioA",
	"1:0": "copropietarioB",
	"2:0": "copropietarioC",
};

// Users who live in the coproperty as residents (no unit of their own), or who work there.
const STAFF_AND_RESIDENTS: {
	coIndex: number;
	key: DemoUserKey;
	name: string;
	doc: string;
	unit?: string;
}[] = [
	{
		coIndex: 0,
		key: "residenteA",
		name: "Dev Residente",
		doc: "900000101",
		unit: "102",
	},
	{ coIndex: 0, key: "staffA", name: "Dev Personal", doc: "900000102" },
	{ coIndex: 0, key: "accountantA", name: "Dev Contador", doc: "900000103" },
	{ coIndex: 0, key: "adminA", name: "Dev Administrador", doc: "900000104" },
	{ coIndex: 0, key: "porteriaA", name: "Dev Portería", doc: "900000105" },
	{
		coIndex: 2,
		key: "adminC",
		name: "Dev Administradora Norte",
		doc: "900000201",
	},
];

export async function seedResidents(ids: DemoUsers): Promise<void> {
	let ownerCounter = 0;
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		// Units first: unit_membership and persons reference them.
		const unitRows = UNIT_CODES.map((code, i) => ({
			id: unitId(c, i),
			copropertyId,
			countryCode: "CO",
			unitCode: code,
			unitType: "apartamento",
			kindCode: "apartamento",
			floor: Number(code[0]),
			areaM2: String(58 + (i % 3) * 12),
		}));
		await ownerTx(copropertyId, (tx) =>
			tx.insert(units).values(unitRows).onConflictDoNothing(),
		);

		// Owners: one per unit. The first unit belongs to the demo copropietario of that coproperty.
		for (let i = 0; i < UNIT_CODES.length; i++) {
			const devKey = USER_OWNERS[`${c}:${i}`];
			const slot = i + 1;
			const name =
				OWNER_NAMES[ownerCounter++ % OWNER_NAMES.length] ?? "Propietario Demo";
			const row = {
				id: personId(c, slot),
				copropertyId,
				countryCode: "CO",
				documentType: "CC",
				documentNumber: String(10_000_000 + c * 100 + slot),
				userId: devKey ? ids[devKey] : null,
				fullName: devKey ? devNameFor(devKey) : name,
				email: devKey ? null : `propietario.${c}.${slot}@demo.gestiaph.local`,
			};
			await ownerTx(copropertyId, async (tx) => {
				await tx.insert(persons).values(row).onConflictDoNothing();
				await tx
					.insert(unitMemberships)
					.values({
						id: unitMembershipId(c, slot),
						unitId: unitId(c, i),
						personId: row.id,
						copropertyId,
						role: "copropietario",
						validFrom: "2024-01-01",
					})
					.onConflictDoNothing();
			});
		}

		// Staff, residents and administrators who are demo users.
		for (const extra of STAFF_AND_RESIDENTS.filter((e) => e.coIndex === c)) {
			const slot = 50 + STAFF_AND_RESIDENTS.indexOf(extra);
			await ownerTx(copropertyId, async (tx) => {
				await tx
					.insert(persons)
					.values({
						id: personId(c, slot),
						copropertyId,
						countryCode: "CO",
						documentType: "CC",
						documentNumber: extra.doc,
						userId: ids[extra.key],
						fullName: extra.name,
						email: null,
					})
					.onConflictDoNothing();
				if (extra.unit) {
					const i = UNIT_CODES.indexOf(
						extra.unit as (typeof UNIT_CODES)[number],
					);
					await tx
						.insert(unitMemberships)
						.values({
							id: unitMembershipId(c, slot),
							unitId: unitId(c, i),
							personId: personId(c, slot),
							copropertyId,
							role: "residente",
							validFrom: "2025-01-01",
						})
						.onConflictDoNothing();
				}
			});
		}
	}
}

function devNameFor(key: DemoUserKey): string {
	const names: Partial<Record<DemoUserKey, string>> = {
		copropietarioA: "Dev A",
		copropietarioB: "Dev B",
		copropietarioC: "Dev C",
	};
	return names[key] ?? key;
}
