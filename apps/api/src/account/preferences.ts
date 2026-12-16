import {
	PREFERENCIAS_POR_DEFECTO,
	type Preferencias,
	preferenciasSchema,
} from "@gestiaph/contracts/preferences";
import { eq } from "drizzle-orm";
import { getSessionForRequest } from "../auth/session.ts";
import { userPreferences } from "../db/schema.ts";
import {
	isDevAuthEnabled,
	resolveUserIdFromRequest,
} from "../tenant/auth-dev.ts";
import { errorResponse } from "../tenant/errors.ts";
import { withUserContext } from "../tenant/rls.ts";

/**
 * Preferências pessoais da conta (ADR-055 seção 9.1, fatia 1; issue #962). Self-only: a linha pertence ao próprio
 * usuário e a policy user_preferences_self (FORCE RLS) só deixa ler e gravar com app.user_id igual ao dono.
 * Sem X-Coproperty-Id: a conta não é de um condomínio.
 */

/** Usuário da requisição: sessão Better Auth, ou X-Dev-User-Id quando o dev auth está ligado (mesmo fluxo de tenant/routes.ts). */
async function resolverUsuario(request: Request): Promise<string | Response> {
	if (isDevAuthEnabled()) return resolveUserIdFromRequest(request);
	const session = await getSessionForRequest(request);
	if (!session?.user) return errorResponse("unauthenticated");
	return session.user.id;
}

function paraCorpo(linha: {
	idioma: string;
	atajoEnvio: string;
	sonido: boolean;
	notificaciones: boolean;
}): Preferencias {
	return preferenciasSchema.parse({
		idioma: linha.idioma,
		atajoEnvio: linha.atajoEnvio,
		sonido: linha.sonido,
		notificaciones: linha.notificaciones,
	});
}

/** GET: sem linha gravada responde os padrões, nunca 404. */
export async function handleGetPreferences(
	request: Request,
): Promise<Response> {
	const userId = await resolverUsuario(request);
	if (userId instanceof Response) return userId;
	const linhas = await withUserContext(userId, (tx) =>
		tx
			.select({
				idioma: userPreferences.idioma,
				atajoEnvio: userPreferences.atajoEnvio,
				sonido: userPreferences.sonido,
				notificaciones: userPreferences.notificaciones,
			})
			.from(userPreferences)
			.where(eq(userPreferences.userId, userId))
			.limit(1),
	);
	const [linha] = linhas;
	return Response.json(linha ? paraCorpo(linha) : PREFERENCIAS_POR_DEFECTO);
}

/** PUT: substituição completa (campo omitido volta ao padrão). Corpo inválido ou com chave desconhecida vira 400. */
export async function handlePutPreferences(
	request: Request,
): Promise<Response> {
	const userId = await resolverUsuario(request);
	if (userId instanceof Response) return userId;
	const json: unknown = await request.json().catch(() => undefined);
	const parsed = preferenciasSchema.safeParse(json);
	if (!parsed.success) return errorResponse("validationFailed");
	const dados = parsed.data;
	const [salva] = await withUserContext(userId, (tx) =>
		tx
			.insert(userPreferences)
			.values({ userId, ...dados, updatedAt: new Date() })
			.onConflictDoUpdate({
				target: userPreferences.userId,
				set: { ...dados, updatedAt: new Date() },
			})
			.returning({
				idioma: userPreferences.idioma,
				atajoEnvio: userPreferences.atajoEnvio,
				sonido: userPreferences.sonido,
				notificaciones: userPreferences.notificaciones,
			}),
	);
	if (!salva) return errorResponse("validationFailed");
	return Response.json(paraCorpo(salva));
}
