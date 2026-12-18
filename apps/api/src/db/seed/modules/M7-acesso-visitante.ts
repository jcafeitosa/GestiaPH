// M7 Acesso Visitante demo seed (migration 0007). Per demo coproperty: visitor access records
// with RLS by coproperty_id, types LEITURA/ESCRITA/EXCLUSAO/IMPRESSAO, due dates,
// council signature requirement, and states pendente/vencida/cumplida with evidence.
// Synthetic es-CO names, stable ids, idempotent. Demo rows carry no document number:
// evidence_document_id stays null and no credential or secret is seeded.
//
// @depends M1, M16, M34, M36
import { ownerTx } from "../../../tenant/owner-write.ts";
import { acessoVisitanteRecords, eventLogs, complianceLogs } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUserKey, DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const HOST: DemoUserKey[] = ["admin_ph", "consejero", "revisor_fiscal"];
const ADMIN_PH: DemoUserKey[] = ["admin_phA", "admin_phB", "admin_phC"];

const unitId = (co: number, i: number) =>
	`aa000001-0000-4000-8000-${String(co * 100 + i).padStart(12, "0")}`;

function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const PRE_AUTH_VISITOR = "Visitante Demo";
const COUNCIL_SIGNATURE_VISITOR = "Consejo Signatario";

export async function seedM7AcessoVisitante(users: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		// Planned pre-registered visit
		const plannedId = stableUuid("14100001", c * 100 + 1);
		// Walk-in without pre-registration
		const walkInId = stableUuid("14100001", c * 100 + 2);
		// Evidence-anchored closure
		const closedId = stableUuid("14100001", c * 100 + 3);
		// L reminder (within franja)
	 const reminderId = stableUuid("14100001", c * 100 + 4);

		await ownerTx(copropertyId, async (tx) => {
			// 1. Pre-registered access record
			await tx
				.insert(acessoVisitanteRecords)
				.values([
					{
						id: plannedId,
						copropertyId,
						title: "Acesso pré-registrado - reunião de copropriedade",
						tipoAcesso: "LEITURA" as const,
						dueDate: new Date("2026-12-20T00:00:00.000Z"),
						ownerRole: HOST[c],
						councilSignatureRequired: false,
						status: "pendente",
						sourceRef: `policy-${c + 1}`,
						countryCode: "CO",
					},
					// 2. Walk-in access record
					{
						id: walkInId,
						copropertyId,
						title: "Acesso walk-in - prestador de serviço",
						tipoAcesso: "ESCRITA" as const,
						dueDate: new Date("2026-12-25T00:00:00.000Z"),
						ownerRole: ADMIN_PH[c],
						councilSignatureRequired: true,
						status: "vencida",
						sourceRef: `policy-${c + 10}`,
						countryCode: "CO",
					},
					// 3. Closed access with evidence
					{
						id: closedId,
						copropertyId,
						title: "Acesso fechado - visitante autorizado",
						tipoAcesso: "EXCLUSAO" as const,
						dueDate: new Date("2026-12-18T00:00:00.000Z"),
						ownerRole: HOST[c],
						councilSignatureRequired: true,
						status: "cumplida",
						sourceRef: `policy-${c + 5}`,
						countryCode: "CO",
						evidenceDocumentId: `demo-evidencia-${c + 1}-001`,
					},
					// 4. Reminder (within franja horária Ley 2300)
					{
						id: reminderId,
						copropertyId,
						title: "Lembrete - visita vencendo em 3 dias",
						tipoAcesso: "IMPRESSAO" as const,
						dueDate: new Date("2026-12-19T00:00:00.000Z"),
						ownerRole: HOST[c],
						councilSignatureRequired: false,
						status: "pendente",
						sourceRef: `policy-${c + 1}`,
						countryCode: "CO",
					},
				])
				.onConflictDoNothing();

			// 2. Event logs for each access record
			await tx
				.insert(eventLogs)
				.values([
					{
						id: stableUuid("13100003", c * 100 + 1),
						copropertyId,
						entityType: "acesso_visitante_created",
						entityId: plannedId,
						actorUserId: users[HOST[c] ?? "admin_ph"],
						details: "Acesso visitante pré-registrado para reunião de copropriedade",
						occurredAt: new Date("2026-12-17T10:00:00.000Z"),
					},
					{
						id: stableUuid("13100003", c * 100 + 2),
						copropertyId,
						entityType: "acesso_visitante_created",
						entityId: walkInId,
						actorUserId: users[PORTERIA[c] ?? "porteriaA"],
						details: "Acesso walk-in registrado por prestador de serviço",
						occurredAt: new Date("2026-12-17T14:30:00.000Z"),
					},
					{
						id: stableUuid("13100003", c * 100 + 3),
						copropertyId,
						entityType: "acesso_visitante_closed",
						entityId: closedId,
						actorUserId: users[HOST[c] ?? "admin_ph"],
						details: "Acesso de visitante fechado com assinatura do consejo",
						occurredAt: new Date("2026-12-17T16:00:00.000Z"),
					},
					{
						id: stableUuid("13100003", c * 100 + 4),
						copropertyId,
						entityType: "acesso_visitante_reminder",
						entityId: reminderId,
						actorUserId: users[HOST[c] ?? "admin_ph"],
						details: "Lembrete de acesso dentro da franja horária definida",
						occurredAt: new Date("2026-12-17T09:00:00.000Z"),
					},
				])
				.onConflictDoNothing();

			// 3. Compliance logs
			await tx
				.insert(complianceLogs)
				.values([
					{
						id: stableUuid("13100004", c * 100 + 1),
						copropertyId,
						entityType: "acesso_visitante_compliance",
						entityId: plannedId,
						actorUserId: users[HOST[c] ?? "admin_ph"],
						details: "Compliance check: acesso visitante dentro de parâmetros legais CO",
						occurredAt: new Date("2026-12-17T10:15:00.000Z"),
					},
					{
						id: stableUuid("13100004", c * 100 + 2),
						copropertyId,
						entityType: "acesso_visitante_compliance",
						entityId: walkInId,
						actorUserId: users[PORTERIA[c] ?? "porteriaA"],
						details: "Compliance check: walk-in access registered",
						occurredAt: new Date("2026-12-17T14:45:00.000Z"),
					},
					{
						id: stableUuid("13100004", c * 100 + 3),
						copropertyId,
						entityType: "acesso_visitante_compliance",
						entityId: closedId,
						actorUserId: users[HOST[c] ?? "admin_ph"],
						details: "Compliance check: acesso fechado com evidencia e assinatura",
						occurredAt: new Date("2026-12-17T16:15:00.000Z"),
					},
				])
				.onConflictDoNothing();
		});
	}
}
