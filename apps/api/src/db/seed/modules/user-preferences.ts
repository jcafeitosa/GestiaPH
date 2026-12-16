// User preferences: one row per demo user (the table has no coproperty, it belongs to the account). Idempotent.
// Each row is written inside its own user context, because the policy is FORCE RLS: even the owner needs app.user_id.
import { sql } from "drizzle-orm";
import { withUserContext } from "../../../tenant/rls.ts";
import { userPreferences } from "../../schema.ts";
import type { DemoUserKey, DemoUsers } from "./users.ts";

type DemoPreference = {
	key: DemoUserKey;
	atajoEnvio: "enter" | "ctrl-enter";
	sonido: boolean;
	notificaciones: boolean;
};

const DEMO_PREFERENCES: DemoPreference[] = [
	{
		key: "adminA",
		atajoEnvio: "ctrl-enter",
		sonido: false,
		notificaciones: true,
	},
	{
		key: "copropietarioA",
		atajoEnvio: "enter",
		sonido: true,
		notificaciones: false,
	},
	{
		key: "porteriaA",
		atajoEnvio: "enter",
		sonido: false,
		notificaciones: false,
	},
];

export async function seedUserPreferences(users: DemoUsers): Promise<void> {
	for (const pref of DEMO_PREFERENCES) {
		const userId = users[pref.key];
		const values = {
			userId,
			idioma: "es-CO",
			atajoEnvio: pref.atajoEnvio,
			sonido: pref.sonido,
			notificaciones: pref.notificaciones,
		};
		await withUserContext(userId, async (tx) => {
			await tx
				.insert(userPreferences)
				.values(values)
				.onConflictDoUpdate({
					target: userPreferences.userId,
					set: {
						idioma: values.idioma,
						atajoEnvio: values.atajoEnvio,
						sonido: values.sonido,
						notificaciones: values.notificaciones,
						updatedAt: sql`now()`,
					},
				});
		});
	}
}
