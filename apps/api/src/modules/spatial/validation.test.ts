// Configuración del directorio: unitNodes is computed on the server from unit.node_id. Runs only with TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { units } from "../../db/schema.ts";
import {
	ownerInsertCoproperties,
	ownerInsertManagementCompanies,
	ownerTx,
} from "../../tenant/owner-write.ts";
import { createSpaceNode, getConfigurationValidation } from "./service.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)(
	"configuración del directorio: validación en servidor (Postgres)",
	() => {
		const mcId = crypto.randomUUID();
		const coId = crypto.randomUUID();
		const ctx = {
			userId: `val-${crypto.randomUUID()}`,
			copropertyId: coId,
			managementCompanyId: mcId,
		};
		const unitIds = [crypto.randomUUID(), crypto.randomUUID()];

		beforeAll(async () => {
			await ownerInsertManagementCompanies({
				id: mcId,
				legalName: "validation svc",
			});
			await ownerInsertCoproperties({
				id: coId,
				managementCompanyId: mcId,
				displayName: "Val",
				countryCode: "CO",
			});
		});

		test("no units: unitNodes fails and total is 0", async () => {
			const v = await getConfigurationValidation(ctx);
			expect(v.unitNodes).toEqual({ status: "fail", total: 0, withoutNode: 0 });
			expect(v.sectorRepresentatives.status).toBe("pending_migration");
		});

		test("units without a node: unitNodes fails and counts them", async () => {
			for (const id of unitIds) {
				await ownerTx(coId, (tx) =>
					tx.insert(units).values({
						id,
						copropertyId: coId,
						countryCode: "CO",
						unitCode: `val-${id}`,
						unitType: "apartamento",
						kindCode: "apartamento",
					}),
				);
			}
			const v = await getConfigurationValidation(ctx);
			expect(v.unitNodes).toEqual({ status: "fail", total: 2, withoutNode: 2 });
		});

		test("every unit placed in the tree: unitNodes is ok", async () => {
			const torre = await createSpaceNode(ctx, {
				parentId: null,
				kind: "torre",
				code: "T1",
				name: "Torre 1",
				sort: 0,
			});
			for (const id of unitIds) {
				await ownerTx(coId, (tx) =>
					tx.update(units).set({ nodeId: torre.id }).where(eq(units.id, id)),
				);
			}
			const v = await getConfigurationValidation(ctx);
			expect(v.unitNodes).toEqual({ status: "ok", total: 2, withoutNode: 0 });
		});

		test("cross-tenant: counts only the caller's coproperty, never another one's unplaced units", async () => {
			const otherCoId = crypto.randomUUID();
			const otherCtx = {
				userId: `val-b-${crypto.randomUUID()}`,
				copropertyId: otherCoId,
				managementCompanyId: mcId,
			};
			await ownerInsertCoproperties({
				id: otherCoId,
				managementCompanyId: mcId,
				displayName: "Val B",
				countryCode: "CO",
			});
			const otherUnitId = crypto.randomUUID();
			await ownerTx(otherCoId, (tx) =>
				tx.insert(units).values({
					id: otherUnitId,
					copropertyId: otherCoId,
					countryCode: "CO",
					unitCode: `valb-${otherUnitId}`,
					unitType: "apartamento",
					kindCode: "apartamento",
				}),
			);
			// Coproperty A has every unit placed and must stay "ok" even though B has an unplaced unit.
			const a = await getConfigurationValidation(ctx);
			expect(a.unitNodes).toEqual({ status: "ok", total: 2, withoutNode: 0 });
			const b = await getConfigurationValidation(otherCtx);
			expect(b.unitNodes).toEqual({ status: "fail", total: 1, withoutNode: 1 });
		});
	},
);
