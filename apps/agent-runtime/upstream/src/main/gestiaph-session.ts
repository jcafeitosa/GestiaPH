import {
	activeMembershipsFromResponse,
	disabledCapabilityResponse,
	projectPlatformMe,
	resolveAccountRoute,
} from "../../../adapters/gestiaph/account-bridge";

export type GestiaphSessionTransport = {
	fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
	clearSession: () => Promise<void>;
};

export type GestiaphSessionOptions = {
	apiUrl: string;
	transport: GestiaphSessionTransport;
};

export type GestiaphSessionResult = { status: number; body: unknown };

const AUTH_PREFIX = "/api/auth/";

export function createGestiaphSession({ apiUrl, transport }: GestiaphSessionOptions) {
	const origin = apiUrl;

	async function send(method: string, path: string, json?: unknown): Promise<Response> {
		const headers: Record<string, string> = { origin };
		if (json !== undefined) headers["content-type"] = "application/json";
		return transport.fetch(`${apiUrl}${path}`, {
			method,
			headers,
			body: json === undefined ? undefined : JSON.stringify(json),
			credentials: "include",
			cache: "no-store",
		});
	}

	async function readJson(response: Response): Promise<unknown> {
		return response.json().catch(() => null);
	}

	async function request(method: string, path: string): Promise<GestiaphSessionResult> {
		const route = resolveAccountRoute(method, path);
		if (route.kind === "disabled") return disabledCapabilityResponse(route);
		const response = await send(route.method, route.path);
		const body = await readJson(response);
		if (!response.ok) return { status: response.status, body };
		if (route.path === "/v1/me") return { status: 200, body: projectPlatformMe(body) };
		if (route.path === "/v1/session/memberships") {
			return { status: 200, body: { memberships: activeMembershipsFromResponse(body) } };
		}
		return { status: response.status, body };
	}

	async function signIn(input: { email: string; password: string }): Promise<GestiaphSessionResult> {
		const response = await send("POST", `${AUTH_PREFIX}sign-in/email`, input);
		return { status: response.status, body: await readJson(response) };
	}

	async function signOut(): Promise<GestiaphSessionResult> {
		try {
			const response = await send("POST", `${AUTH_PREFIX}sign-out`, {});
			return { status: response.status, body: await readJson(response) };
		} finally {
			await transport.clearSession();
		}
	}

	return { request, signIn, signOut };
}
