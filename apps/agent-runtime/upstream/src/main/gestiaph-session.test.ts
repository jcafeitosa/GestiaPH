import { describe, expect, test, vi } from "vitest";
import { CAPABILITY_UNAVAILABLE } from "../../../adapters/gestiaph/account-bridge";
import { createGestiaphSession, type GestiaphSessionTransport } from "./gestiaph-session";

const API_URL = "https://api.gestiaph.test";
const ORIGIN = "https://api.gestiaph.test";

function jsonResponse(status: number, body: unknown): Response {
	return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function transportWith(fetch: GestiaphSessionTransport["fetch"]) {
	const clearSession = vi.fn(async () => {});
	const transport: GestiaphSessionTransport = { fetch, clearSession };
	return { transport, clearSession };
}

describe("createGestiaphSession", () => {
	test("returns only ACTIVE memberships from GET /v1/session/memberships", async () => {
		const fetch = vi.fn(async () =>
			jsonResponse(200, {
				memberships: [
					{ management_company_id: "mc1", coproperty_id: "c1", coproperty_name: "Activa", status: "ACTIVE", roles: ["copropietario"] },
					{ management_company_id: "mc1", coproperty_id: "c2", coproperty_name: "Desvinculada", status: "UNLINKED", roles: ["copropietario"] },
				],
			}),
		);
		const session = createGestiaphSession({ apiUrl: API_URL, transport: transportWith(fetch).transport });

		const result = await session.request("GET", "/v1/session/memberships");

		expect(result.status).toBe(200);
		expect(result.body).toEqual({
			memberships: [
				{ management_company_id: "mc1", coproperty_id: "c1", coproperty_name: "Activa", status: "ACTIVE", roles: ["copropietario"] },
			],
		});
		expect(fetch).toHaveBeenCalledWith(`${API_URL}/v1/session/memberships`, expect.objectContaining({ method: "GET" }));
	});

	test("projects GET /v1/me to the desktop account shape", async () => {
		const fetch = vi.fn(async () => jsonResponse(200, { id: "u1", email: "es@example.test", name: "Usuario" }));
		const session = createGestiaphSession({ apiUrl: API_URL, transport: transportWith(fetch).transport });

		const result = await session.request("GET", "/v1/me");

		expect(result).toEqual({
			status: 200,
			body: { id: "u1", email: "es@example.test", name: "Usuario", avatarUrl: null, analyticsEnabled: null },
		});
	});

	test("answers a disabled route with 501 capability_unavailable and never calls the network", async () => {
		const fetch = vi.fn(async () => jsonResponse(200, {}));
		const session = createGestiaphSession({ apiUrl: API_URL, transport: transportWith(fetch).transport });

		const result = await session.request("POST", "/v1/projects/create");

		expect(result.status).toBe(501);
		expect(result.body).toMatchObject({ code: CAPABILITY_UNAVAILABLE });
		expect(fetch).not.toHaveBeenCalled();
	});

	test("sends sign-in to Better Auth with the trusted Origin and returns its response", async () => {
		const fetch = vi.fn(async () => jsonResponse(200, { redirect: false, token: "t" }));
		const session = createGestiaphSession({ apiUrl: API_URL, transport: transportWith(fetch).transport });

		const result = await session.signIn({ email: "es@example.test", password: "clave-sintetica-1" });

		expect(result.status).toBe(200);
		expect(fetch).toHaveBeenCalledWith(
			`${API_URL}/api/auth/sign-in/email`,
			expect.objectContaining({
				method: "POST",
				headers: expect.objectContaining({ origin: ORIGIN, "content-type": "application/json" }),
				body: JSON.stringify({ email: "es@example.test", password: "clave-sintetica-1" }),
			}),
		);
	});

	test("sign-out calls the real endpoint and clears the partition even when the endpoint fails", async () => {
		const fetch = vi.fn(async () => {
			throw new TypeError("fetch failed");
		});
		const { transport, clearSession } = transportWith(fetch);
		const session = createGestiaphSession({ apiUrl: API_URL, transport });

		await expect(session.signOut()).rejects.toThrow("fetch failed");

		expect(fetch).toHaveBeenCalledWith(
			`${API_URL}/api/auth/sign-out`,
			expect.objectContaining({ method: "POST", headers: expect.objectContaining({ origin: ORIGIN }) }),
		);
		expect(clearSession).toHaveBeenCalledTimes(1);
	});

	test("sign-out clears the partition after a successful endpoint call", async () => {
		const fetch = vi.fn(async () => jsonResponse(200, { success: true }));
		const { transport, clearSession } = transportWith(fetch);
		const session = createGestiaphSession({ apiUrl: API_URL, transport });

		const result = await session.signOut();

		expect(result.status).toBe(200);
		expect(clearSession).toHaveBeenCalledTimes(1);
	});
});
