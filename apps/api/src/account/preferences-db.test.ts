// Preferências pessoais (ADR-055 fatia 1, issue #962): GET/PUT /v1/me/preferences sob Postgres com FORCE RLS.
// Prova: sem sessão 401; sem linha = padrões; PUT e GET ida e volta; 400 em valor ruim e chave desconhecida;
// usuário B não lê nem grava a linha de A, e o banco recusa insert com user_id de outro usuário. Gated em TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { inArray } from "drizzle-orm";
import { createApp } from "../app.ts";
import { db } from "../db/client.ts";
import { userPreferences } from "../db/schema.ts";
import { DEV_USER_ALPHA, DEV_USER_THETA } from "../tenant/dev-store.ts";
import { ensureDevMemberships } from "../tenant/owner-write.ts";
import { withUserContext } from "../tenant/rls.ts";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)(
	"GET/PUT /v1/me/preferences (Postgres, FORCE RLS)",
	() => {
		const app = createApp();
		const URL_PREF = "http://localhost/v1/me/preferences";

		beforeAll(async () => {
			await ensureDevMemberships();
			// Estado limpo para os dois usuários do teste. gestiaph_app não tem DELETE em user_preferences (migration 0153:
			// a linha sai pelo cascade do usuário), então a limpeza usa a conexão de teste (dona da tabela), não withUserContext.
			await db
				.delete(userPreferences)
				.where(
					inArray(userPreferences.userId, [DEV_USER_ALPHA, DEV_USER_THETA]),
				);
		});

		function chamar(
			userId: string | null,
			method: "GET" | "PUT",
			body?: unknown,
		): Promise<Response> {
			const headers = new Headers({ "content-type": "application/json" });
			if (userId) headers.set("x-dev-user-id", userId);
			return Promise.resolve(
				app.handle(
					new Request(URL_PREF, {
						method,
						headers,
						body: body === undefined ? undefined : JSON.stringify(body),
					}),
				),
			);
		}

		test("sem sessão responde 401", async () => {
			const res = await chamar(null, "GET");
			expect(res.status).toBe(401);
		});

		test("sem linha gravada o GET responde os padrões", async () => {
			const res = await chamar(DEV_USER_ALPHA, "GET");
			expect(res.status).toBe(200);
			expect(await res.json()).toEqual({
				idioma: "es-CO",
				atajoEnvio: "enter",
				sonido: true,
				notificaciones: true,
			});
		});

		test("PUT grava e GET devolve o mesmo valor (ida e volta)", async () => {
			const dados = {
				idioma: "es-CO",
				atajoEnvio: "ctrl-enter",
				sonido: false,
				notificaciones: false,
			};
			const put = await chamar(DEV_USER_ALPHA, "PUT", dados);
			expect(put.status).toBe(200);
			expect(await put.json()).toEqual(dados);
			const get = await chamar(DEV_USER_ALPHA, "GET");
			expect(await get.json()).toEqual(dados);
		});

		test("valor fora do conjunto e chave desconhecida respondem 400", async () => {
			expect(
				(await chamar(DEV_USER_ALPHA, "PUT", { idioma: "pt-BR" })).status,
			).toBe(400);
			expect(
				(await chamar(DEV_USER_ALPHA, "PUT", { atajoEnvio: "tab" })).status,
			).toBe(400);
			expect(
				(
					await chamar(DEV_USER_ALPHA, "PUT", {
						sonido: true,
						user_id: DEV_USER_THETA,
					})
				).status,
			).toBe(400);
		});

		test("usuário B não lê a preferência de A", async () => {
			await chamar(DEV_USER_ALPHA, "PUT", {
				idioma: "es-CO",
				atajoEnvio: "ctrl-enter",
				sonido: false,
				notificaciones: false,
			});
			const res = await chamar(DEV_USER_THETA, "GET");
			expect(await res.json()).toEqual({
				idioma: "es-CO",
				atajoEnvio: "enter",
				sonido: true,
				notificaciones: true,
			});
		});

		test("usuário B não grava a linha de A: o PUT escreve só a linha de B", async () => {
			await chamar(DEV_USER_THETA, "PUT", {
				idioma: "es-CO",
				atajoEnvio: "enter",
				sonido: true,
				notificaciones: false,
			});
			const deA = await chamar(DEV_USER_ALPHA, "GET");
			expect(await deA.json()).toEqual({
				idioma: "es-CO",
				atajoEnvio: "ctrl-enter",
				sonido: false,
				notificaciones: false,
			});
		});

		test("o banco recusa insert com user_id de outro usuário (FORCE RLS)", async () => {
			await expect(
				withUserContext(DEV_USER_THETA, (tx) =>
					tx.insert(userPreferences).values({
						userId: DEV_USER_ALPHA,
						idioma: "es-CO",
						atajoEnvio: "enter",
						sonido: true,
						notificaciones: true,
					}),
				),
			).rejects.toThrow();
		});
	},
);
