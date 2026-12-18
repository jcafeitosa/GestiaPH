/**
 * Paridade entre as rotas que o app registra e o catálogo que alimenta o OpenAPI.
 *
 * O gate de inventário (route-inventory.test.ts) só enxerga o catálogo. Uma rota registrada direto em app.ts,
 * fora do catálogo, passa sem ser vista. Este teste lê o que o Elysia de fato registra e compara nos dois sentidos:
 * - toda rota registrada (exceto OPTIONS, gerado pelo CORS) precisa estar no catálogo, ou em UNDOCUMENTED com motivo;
 * - toda chave do catálogo precisa estar registrada (catálogo sem handler é drift);
 * - toda exceção em UNDOCUMENTED precisa continuar registrada e continuar fora do catálogo (exceção obsoleta falha).
 */
import { describe, expect, test } from "bun:test";
import { ROUTE_CATALOG } from "./catalog.ts";
import { createApp } from "../app.ts";

/** Rotas registradas que propositalmente não estão no catálogo, cada uma com o motivo. Lista deve ficar curta. */
const UNDOCUMENTED: Record<string, string> = {
	"GET /livez": "sonda de liveness de orquestrador, detail.hide: true (app.ts).",
	"GET /readyz": "sonda de readiness com estado do banco, detail.hide: true (app.ts).",
	"GET /metrics": "métricas Prometheus, protegidas por METRICS_TOKEN, detail.hide: true (app.ts).",
	"GET /v1/status/summary":
		"resumo de status com detail.hide: true (app.ts). Pendente: documentar ou manter oculta (decisão do CTO).",
};

function registeredKeys(): Set<string> {
	const app = createApp() as unknown as { routes: { method: string; path: string }[] };
	const keys = new Set<string>();
	for (const r of app.routes) {
		if (r.method === "OPTIONS") continue;
		keys.add(`${r.method} ${r.path}`);
	}
	return keys;
}

describe("paridade rotas registradas x catálogo OpenAPI", () => {
	const registered = registeredKeys();
	// OPTIONS (CORS) fica fora dos dois lados, como em registeredKeys().
	const catalog = new Set(Object.keys(ROUTE_CATALOG).filter((k) => !k.startsWith("OPTIONS ")));

	test("toda rota registrada está no catálogo ou em UNDOCUMENTED com motivo", () => {
		const undocumented = [...registered].filter((k) => !catalog.has(k) && !(k in UNDOCUMENTED)).sort();
		expect(undocumented).toEqual([]);
	});

	test("toda chave do catálogo está registrada no app (catálogo sem handler é drift)", () => {
		const unregistered = [...catalog].filter((k) => !registered.has(k)).sort();
		expect(unregistered).toEqual([]);
	});

	test("toda exceção em UNDOCUMENTED ainda é rota registrada e ainda está fora do catálogo", () => {
		const stale = Object.keys(UNDOCUMENTED).filter((k) => !registered.has(k) || catalog.has(k)).sort();
		expect(stale).toEqual([]);
	});
});
