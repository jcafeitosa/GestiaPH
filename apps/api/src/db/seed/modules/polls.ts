// M17 encuestas demo seed: one published sondeo per demo coproperty so the
// /encuestas screen has data on a fresh demo. Data in español (Colombia).
// Idempotent: stable ids, onConflictDoNothing; a rerun inserts nothing.
// Writes through ownerTx, whose owner inherits gestiaph_app membership, so the
// TO gestiaph_app policy (rule C) applies. No votes are seeded: results stay
// withheld until real units vote (minimum 3 responses, poll-rules RN-5/RN-6).
import { ownerTx } from "../../../tenant/owner-write.ts";
import { poll, pollOption } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;
const TITLES = [
	"¿Qué horario prefieres para el gimnasio?",
	"¿Qué mejora priorizamos en las zonas comunes?",
	"¿Qué día prefieres para la jornada de reciclaje?",
] as const;
const OPTIONS = [
	["5:00 a. m. a 9:00 p. m.", "6:00 a. m. a 10:00 p. m.", "24 horas con reserva"],
	["Parque infantil", "Salón social", "Sendero y zonas verdes"],
	["Sábado en la mañana", "Domingo en la mañana", "Viernes en la tarde"],
] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

const pollId = (co: number) => stableUuid("cc000017", co);
const optionId = (co: number, i: number) => stableUuid("dd000017", co * 10 + i);

export async function seedPolls(): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(poll)
				.values({
					id: pollId(c),
					copropertyId,
					title: TITLES[c] ?? TITLES[0],
					kind: "sondeo",
					status: "published",
					// Long window so the demo poll is open whenever the seed runs in the pilot period.
					opensAt: new Date("2026-12-01T05:00:00.000Z"),
					closesAt: new Date("2027-06-30T05:00:00.000Z"),
					disclaimerKey: "poll.disclaimer.non_binding.v1",
					oneVotePerUnit: true,
					allowChange: true,
					anonymous: false,
					maxChoices: 1,
					allowResidents: true,
					liveResults: false,
					createdBy: "seed-demo",
					publishedAt: new Date("2026-12-01T05:00:00.000Z"),
				})
				.onConflictDoNothing();
			await tx
				.insert(pollOption)
				.values(
					(OPTIONS[c] ?? OPTIONS[0]).map((label, position) => ({
						id: optionId(c, position),
						copropertyId,
						pollId: pollId(c),
						label,
						position,
					})),
				)
				.onConflictDoNothing();
		});
	}
}
