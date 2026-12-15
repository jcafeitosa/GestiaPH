import { describe, expect, test } from "bun:test";
import { AccessToken } from "livekit-server-sdk";
import { LIVEKIT_CLIENT_OPTIONS } from "./config.ts";
import { parseRoomName } from "./rooms.ts";
import {
	handleLiveKitWebhook,
	verifyWebhook,
	WEBHOOK_ACTOR,
	webhookEventType,
} from "./webhooks.ts";

const config = {
	url: "wss://lk.test.invalid",
	serverUrl: "wss://lk.test.invalid",
	apiKey: "APItestkey",
	apiSecret: "test-secret-0123456789abcdefghijklmnop",
};
const COP = "3f9c2a1e-6b7d-4e2a-9c1f-0a1b2c3d4e5f";
const UNIT = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const room = `gp:${COP}:intercom:${UNIT}`;

/** Builds a webhook auth header the way LiveKit does: a JWT with a sha256 of the body in `sha256`. */
async function signedHeader(
	body: string,
	secret = config.apiSecret,
): Promise<string> {
	const { createHash } = await import("node:crypto");
	const token = new AccessToken(config.apiKey, secret, {
		identity: "livekit-webhook",
		ttl: 60,
	});
	token.sha256 = createHash("sha256").update(body).digest("base64");
	return token.toJwt();
}

const body = JSON.stringify({
	event: "room_started",
	room: { name: room, sid: "RM_1" },
	createdAt: 1,
});

describe("parseRoomName", () => {
	test("round-trips our room names", () => {
		expect(parseRoomName(room)).toEqual({
			copropertyId: COP,
			kind: "intercom",
			resourceId: UNIT,
		});
	});

	test("rejects names that are not exactly ours", () => {
		expect(parseRoomName(`gp:${COP}:intercom:${UNIT}:extra`)).toBeNull();
		expect(parseRoomName(`gp:not-a-uuid:intercom:${UNIT}`)).toBeNull();
		expect(parseRoomName(`gp:${COP}:unknown:${UNIT}`)).toBeNull();
		expect(parseRoomName("random-room")).toBeNull();
	});
});

describe("verifyWebhook", () => {
	test("accepts a correctly signed event and maps it to its coproperty", async () => {
		const out = await verifyWebhook(config, body, await signedHeader(body));
		expect(out?.event).toBe("room_started");
		expect(out?.copropertyId).toBe(COP);
		expect(out?.resourceId).toBe(UNIT);
	});

	test("refuses a body that was altered after signing", async () => {
		const auth = await signedHeader(body);
		await expect(
			verifyWebhook(
				config,
				body.replace("room_started", "room_finished"),
				auth,
			),
		).rejects.toThrow();
	});

	test("refuses a signature made with another secret", async () => {
		const auth = await signedHeader(
			body,
			"another-secret-0123456789abcdefghijklmnopq",
		);
		await expect(verifyWebhook(config, body, auth)).rejects.toThrow();
	});

	test("refuses a request without the Authorization header", async () => {
		await expect(verifyWebhook(config, body, undefined)).rejects.toThrow(
			/Authorization/,
		);
	});

	test("returns null for a signed event whose room is not ours", async () => {
		const foreign = JSON.stringify({
			event: "room_started",
			room: { name: "other-room", sid: "RM_2" },
			createdAt: 1,
		});
		expect(
			await verifyWebhook(config, foreign, await signedHeader(foreign)),
		).toBeNull();
	});
});

describe("handleLiveKitWebhook", () => {
	const noPersist = async () => "stored" as const;
	const req = (b: string, auth?: string) =>
		new Request("http://x/v1/livekit/webhook", {
			method: "POST",
			body: b,
			headers: auth ? { authorization: auth } : {},
		});

	test("503 when LiveKit is not configured, in the canonical { error, message } body (RF-168)", async () => {
		const res = await handleLiveKitWebhook(req(body), null, noPersist);
		expect(res.status).toBe(503);
		expect(await res.json()).toEqual({
			error: "livekit_not_configured",
			message: "El servicio de video no está configurado.",
		});
	});

	test("401 without a signature or with a wrong one", async () => {
		expect(
			(await handleLiveKitWebhook(req(body), config, noPersist)).status,
		).toBe(401);
		expect(
			(
				await handleLiveKitWebhook(
					req(
						body,
						await signedHeader(body, "other-secret-0123456789abcdefghijklmn"),
					),
					config,
					noPersist,
				)
			).status,
		).toBe(401);
	});

	test("401 when the body does not match the signed hash", async () => {
		const auth = await signedHeader(body);
		expect(
			(await handleLiveKitWebhook(req(`${body} `, auth), config, noPersist))
				.status,
		).toBe(401);
	});

	test("202 for a verified event of ours, 204 for a foreign room", async () => {
		expect(
			(
				await handleLiveKitWebhook(
					req(body, await signedHeader(body)),
					config,
					noPersist,
				)
			).status,
		).toBe(202);
		const foreign = JSON.stringify({
			event: "room_started",
			room: { name: "random-room", sid: "RM_2" },
			createdAt: 1,
		});
		expect(
			(
				await handleLiveKitWebhook(
					req(foreign, await signedHeader(foreign)),
					config,
					noPersist,
				)
			).status,
		).toBe(204);
	});
});

describe("webhook persistence seam", () => {
	const req = (b: string, auth: string) =>
		new Request("http://x/v1/livekit/webhook", {
			method: "POST",
			body: b,
			headers: { authorization: auth },
		});

	test("an unknown tenant is dropped with 204, a storage failure answers 500 so LiveKit retries", async () => {
		const auth = await signedHeader(body);
		expect(
			(
				await handleLiveKitWebhook(
					req(body, auth),
					config,
					async () => "unknownTenant",
				)
			).status,
		).toBe(204);
		const failed = await handleLiveKitWebhook(req(body, auth), config, async () => {
			throw new Error("db down");
		});
		expect(failed.status).toBe(500);
		expect(await failed.json()).toEqual({
			error: "persist_failed",
			message: "No pudimos registrar el evento. Intenta de nuevo.",
		});
	});

	test("only the listed room and egress events are stored, under call.room.<fact>.v1", () => {
		expect(webhookEventType("room_started")).toBe("call.room.room_started.v1");
		expect(webhookEventType("track_published")).toBeNull();
		expect(WEBHOOK_ACTOR).toBe("system:livekit-webhook");
	});
});

describe("LiveKit client options", () => {
	test("every client call is bounded to a few seconds", () => {
		expect(LIVEKIT_CLIENT_OPTIONS.requestTimeout).toBeGreaterThan(0);
		expect(LIVEKIT_CLIENT_OPTIONS.requestTimeout).toBeLessThanOrEqual(10);
	});
});
