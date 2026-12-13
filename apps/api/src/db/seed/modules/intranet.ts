// Intranet demo data for each demo coproperty: published news and notices, and scheduled agenda events, in español
// (Colombia). Idempotent: every id is stable and every insert is onConflictDoNothing, so a rerun changes nothing.
// Dates are fixed in UTC; Bogotá is UTC-5 with no daylight saving.

import { sql } from "drizzle-orm";
import { ownerTx } from "../../../tenant/owner-write.ts";
import { announcement, intranetEvent, intranetPost } from "../../schema.ts";
import { CO_A, CO_B, CO_C } from "../context.ts";
import type { DemoUsers } from "./users.ts";

const COPROPERTIES = [CO_A, CO_B, CO_C] as const;

/** Stable uuid built from a prefix and a counter: same input, same id, so reruns are idempotent. */
function stableUuid(prefix: string, n: number): string {
	return `${prefix}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}
const postId = (co: number, slot: number) => stableUuid("dd000001", co * 100 + slot);
const eventId = (co: number, slot: number) => stableUuid("ee000001", co * 100 + slot);
const announcementId = (co: number, slot: number) => stableUuid("aa000006", co * 100 + slot);

// M6 announcements (frente C): one informativo for the conjunto and one urgente for a tower, es-CO.
const ANNOUNCEMENTS = [
	{
		layer: "informativo",
		title: "Mantenimiento del ascensor el martes",
		body: "El martes de 9:00 a. m. a 12:00 m. el ascensor estará en mantenimiento preventivo. Use las escaleras o el ascensor de carga con acompañamiento de portería.",
		audience: { kind: "conjunto" },
		publishedAt: "2026-12-10T14:00:00Z",
	},
	{
		layer: "urgente",
		title: "Cierre temporal del parqueadero de la torre A",
		body: "Por reparación de la puerta vehicular, el parqueadero de la torre A estará cerrado hoy hasta las 6:00 p. m. Ingrese por la portería principal.",
		audience: { kind: "torre", tower: "A" },
		publishedAt: "2026-12-11T13:00:00Z",
	},
] as const;

type PostSeed = {
	kind: "news" | "notice" | "utility";
	title: string;
	body: string;
	audience: "all" | "owners";
	pinned: boolean;
	publishedAt: string;
};

type EventSeed = {
	title: string;
	description: string;
	location: string;
	audience: "all" | "owners";
	startsAt: string;
	endsAt: string;
};

// Same content for every coproperty, so each one shows a realistic feed. Titles and bodies are fictional.
const POSTS: PostSeed[] = [
	{
		kind: "notice",
		title: "Corte programado de agua el jueves",
		body: "El jueves de 8:00 a. m. a 12:00 m. habrá corte de agua por mantenimiento de la red del edificio. Almacene agua para el uso básico y revise el tanque de su unidad.",
		audience: "all",
		pinned: true,
		publishedAt: "2026-12-01T13:00:00Z",
	},
	{
		kind: "news",
		title: "Se renovó la iluminación de los parqueaderos",
		body: "Ya quedó instalada la iluminación LED en los parqueaderos del sótano 1 y 2. El consumo de energía de las zonas comunes bajó cerca de un 30 % frente al mes anterior.",
		audience: "all",
		pinned: false,
		publishedAt: "2026-12-04T15:00:00Z",
	},
	{
		kind: "utility",
		title: "Horario de la portería durante las festividades",
		body: "Durante los días festivos la portería atenderá de 7:00 a. m. a 9:00 p. m. Las visitas se registran en la entrada con documento de identidad.",
		audience: "all",
		pinned: false,
		publishedAt: "2026-12-08T14:00:00Z",
	},
	{
		kind: "notice",
		title: "Estado de cuenta de la administración para propietarios",
		body: "Los propietarios pueden consultar el estado de cuenta de cartera y las actas de la última asamblea en la sección de documentos de la administración.",
		audience: "owners",
		pinned: false,
		publishedAt: "2026-12-09T16:00:00Z",
	},
];

// Two agenda events per coproperty, in January 2027 (20:00 UTC is 15:00 in Bogotá).
const EVENTS: EventSeed[] = [
	{
		title: "Reunión del comité de convivencia",
		description: "Revisión de los casos de convivencia del último trimestre y propuesta de normas para las zonas comunes.",
		location: "Salón comunal, piso 1",
		audience: "all",
		startsAt: "2027-01-15T20:00:00Z",
		endsAt: "2027-01-15T22:00:00Z",
	},
	{
		title: "Asamblea extraordinaria de propietarios",
		description: "Votación del presupuesto de mantenimiento del próximo año. Solo participan los propietarios con cuota al día.",
		location: "Salón comunal, piso 1",
		audience: "owners",
		startsAt: "2027-01-22T23:00:00Z",
		endsAt: "2027-01-23T01:00:00Z",
	},
];

// Author of each coproperty's demo content: the administrator, or the owner demo user where there is no administrator.
const AUTHORS: Record<number, keyof DemoUsers> = { 0: "adminA", 1: "copropietarioB", 2: "adminC" };

export async function seedIntranet(ids: DemoUsers): Promise<void> {
	for (const [c, copropertyId] of COPROPERTIES.entries()) {
		const authorUserId = ids[AUTHORS[c] ?? "adminA"];
		await ownerTx(copropertyId, async (tx) => {
			await tx
				.insert(intranetPost)
				.values(
					POSTS.map((p, slot) => ({
						id: postId(c, slot + 1),
						copropertyId,
						kind: p.kind,
						title: p.title,
						body: p.body,
						audience: p.audience,
						status: "published",
						pinned: p.pinned,
						publishedAt: new Date(p.publishedAt),
						authorUserId,
					})),
				)
				.onConflictDoNothing();
			await tx
				.insert(intranetEvent)
				.values(
					EVENTS.map((e, slot) => ({
						id: eventId(c, slot + 1),
						copropertyId,
						title: e.title,
						description: e.description,
						location: e.location,
						audience: e.audience,
						status: "scheduled",
						startsAt: new Date(e.startsAt),
						endsAt: new Date(e.endsAt),
						createdByUserId: authorUserId,
					})),
				)
				.onConflictDoNothing();
			await tx
				.insert(announcement)
				.values(
					ANNOUNCEMENTS.map((a, slot) => ({
						id: announcementId(c, slot + 1),
						copropertyId,
						layer: a.layer,
						title: a.title,
						body: a.body,
						// jsonb as text cast: a bare object is stored as a JSON string scalar by the bun driver (see communications/store.ts).
						audience: sql`${JSON.stringify(a.audience)}::text::jsonb`,
						createdBy: authorUserId,
						publishedAt: new Date(a.publishedAt),
						createdAt: new Date(a.publishedAt),
						idempotencyKey: `seed-m6-${c}-${slot + 1}`,
						requestFingerprint: `seed-m6-${c}-${slot + 1}`,
					})),
				)
				.onConflictDoNothing();
		});
	}
}
