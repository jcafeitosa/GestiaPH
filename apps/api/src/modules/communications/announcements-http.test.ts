// M6 PR 1 over HTTP (createApp, dev auth headers), same pattern as polls-http.test.ts.
// Role gates and header/body validation run before any query, so the 403/400/422 matrix needs no database.
// The rest needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../../app.ts";
import { announcement, deliveryAttempt, eventStore, notificationRequest } from "../../db/schema.ts";
import {
	DEV_COPROPERTY_A,
	DEV_COPROPERTY_B,
	DEV_MANAGEMENT_COMPANY_ID,
	DEV_USER_ALPHA,
	DEV_USER_BETA,
	DEV_USER_DELTA,
	DEV_USER_EPSILON,
	DEV_USER_ETA,
	DEV_USER_GAMMA,
	DEV_USER_IOTA,
	DEV_USER_THETA,
	DEV_USER_ZETA,
} from "../../tenant/dev-store.ts";
import {
	ownerInsertCoproperties,
	ownerInsertManagementCompanies,
	ownerTx,
} from "../../tenant/owner-write.ts";
import { announcementDeliveriesResponseSchema } from "@gestiaph/contracts/communications";
import { NOTICE_PUBLISHED_EVENT, NOTICE_READ_EVENT } from "./store.ts";

const app = createApp();
const KEY_A = "http-key-aaaaaaaa";

function call(
	method: string,
	path: string,
	userId: string,
	opts: { body?: unknown; key?: string | null; copropertyId?: string } = {},
) {
	const headers: Record<string, string> = {
		"x-coproperty-id": opts.copropertyId ?? DEV_COPROPERTY_A,
		"x-dev-user-id": userId,
	};
	if (opts.body !== undefined) headers["content-type"] = "application/json";
	if (opts.key) headers["idempotency-key"] = opts.key;
	return app.handle(
		new Request(`http://localhost${path}`, {
			method,
			headers,
			body:
				opts.body === undefined
					? undefined
					: typeof opts.body === "string"
						? opts.body
						: JSON.stringify(opts.body),
		}),
	);
}

const announcementBody = (over: Record<string, unknown> = {}) => ({
	title: "Corte de agua",
	body: "Mañana de 8 a 10.",
	layer: "informativo",
	audience: { kind: "conjunto" },
	...over,
});

describe("M6 PR 1 HTTP: roles outside the spec §3 allow-list get 403 forbidden_role (no database)", () => {
	const blocked: Array<[string, string]> = [
		["residente", DEV_USER_ZETA],
		["porteria", DEV_USER_DELTA],
		["revisor_fiscal", DEV_USER_EPSILON],
		["director", DEV_USER_ETA],
		["staff", DEV_USER_THETA],
		["accountant", DEV_USER_IOTA],
	];
	for (const [role, uid] of blocked) {
		test(`${role} gets 403 on POST announcements`, async () => {
			const res = await call("POST", "/v1/communications/announcements", uid, {
				body: announcementBody(),
				key: KEY_A,
			});
			expect(res.status).toBe(403);
			expect(await res.json()).toMatchObject({ error: "forbidden_role" });
		});
	}

	test("presidente_consejo may not publish a crisis (admin only, spec M6 §3)", async () => {
		const res = await call(
			"POST",
			"/v1/communications/announcements",
			DEV_USER_GAMMA,
			{
				body: announcementBody({
					layer: "crisis",
					crisisCategory: "physical_safety",
					justification: "Incendio",
					approverId: DEV_USER_ALPHA,
				}),
				key: KEY_A,
			},
		);
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: "forbidden_role" });
	});

	test("T-10: the role gate runs before the Idempotency-Key check: a resident without a key gets 403, not 400", async () => {
		const res = await call(
			"POST",
			"/v1/communications/announcements",
			DEV_USER_ZETA,
			{ body: announcementBody() },
		);
		expect(res.status).toBe(403);
	});

	test("T-9: missing or malformed Idempotency-Key answers 400 idempotencyKeyRequired", async () => {
		for (const key of [null, "short", "con espacios aquí"]) {
			const res = await call(
				"POST",
				"/v1/communications/announcements",
				DEV_USER_ALPHA,
				{ body: announcementBody(), key },
			);
			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({
				error: "idempotency_key_required",
			});
		}
	});

	test("body validation answers stable codes (400 broken JSON, 422 rules)", async () => {
		const path = "/v1/communications/announcements";
		const broken = await call("POST", path, DEV_USER_ALPHA, {
			body: "{oops",
			key: KEY_A,
		});
		expect(broken.status).toBe(400);
		expect(await broken.json()).toMatchObject({ error: "invalid_body" });

		const cases: Array<[Record<string, unknown>, string]> = [
			[announcementBody({ title: "  " }), "invalid_title"],
			[announcementBody({ body: "" }), "invalid_content"],
			[announcementBody({ layer: "boletin" }), "invalid_layer"],
			[announcementBody({ layer: "patrocinio" }), "layer_not_available"],
			[announcementBody({ layer: "asamblea" }), "layer_not_available"],
			[announcementBody({ audience: { kind: "mundo" } }), "invalid_audience"],
			[
				announcementBody({
					layer: "crisis",
					crisisCategory: "physical_safety",
				}),
				"justification_required",
			],
			[
				announcementBody({ layer: "crisis", justification: "Incendio" }),
				"crisis_category_required",
			],
			[
				announcementBody({
					layer: "crisis",
					crisisCategory: "commercial",
					justification: "x",
				}),
				"invalid_crisis_category",
			],
			[
				announcementBody({
					layer: "crisis",
					crisisCategory: "physical_safety",
					justification: "Incendio",
				}),
				"approver_required",
			],
			[announcementBody({ approverId: DEV_USER_GAMMA }), "approver_not_allowed"],
		];
		for (const [body, code] of cases) {
			const res = await call("POST", path, DEV_USER_ALPHA, {
				body,
				key: KEY_A,
			});
			expect(res.status).toBe(422);
			expect(await res.json()).toMatchObject({ error: code });
		}
	});

	test("list limit outside 1..100 answers 400 invalidLimit", async () => {
		for (const limit of ["0", "101", "x"]) {
			const res = await call(
				"GET",
				`/v1/communications/announcements?limit=${limit}`,
				DEV_USER_ZETA,
			);
			expect(res.status).toBe(400);
			expect(await res.json()).toMatchObject({ error: "invalid_limit" });
		}
	});

	test("POST /:id/read answers 404 for a non-uuid id before any query (no database)", async () => {
		const res = await call(
			"POST",
			"/v1/communications/announcements/no-es-uuid/read",
			DEV_USER_ZETA,
		);
		expect(res.status).toBe(404);
		expect(await res.json()).toMatchObject({ error: "not_found" });
	});

	test("GET /:id/deliveries: a resident gets 403 forbidden_role before any query (no database)", async () => {
		const id = crypto.randomUUID();
		const res = await call(
			"GET",
			`/v1/communications/announcements/${id}/deliveries`,
			DEV_USER_ZETA,
		);
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: "forbidden_role" });
	});
});

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!DB_TESTS)("M6 PR 1 HTTP with Postgres", () => {
	beforeAll(async () => {
		// Dev coproperties exist only in dev-store; the store needs their rows for country lookups (as other suites seed them).
		await ownerInsertManagementCompanies({
			id: DEV_MANAGEMENT_COMPANY_ID,
			legalName: "Dev M6",
		});
		await ownerInsertCoproperties([
			{
				id: DEV_COPROPERTY_A,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto Dev A",
				countryCode: "CO",
			},
			{
				id: DEV_COPROPERTY_B,
				managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
				displayName: "Conjunto Dev B",
				countryCode: "CO",
			},
		]);
	});

	async function create(
		opts: {
			body?: Record<string, unknown>;
			key?: string;
			userId?: string;
		} = {},
	) {
		return call(
			"POST",
			"/v1/communications/announcements",
			opts.userId ?? DEV_USER_ALPHA,
			{
				body: opts.body ?? announcementBody(),
				key: opts.key ?? crypto.randomUUID(),
			},
		);
	}

	test("POST 201 creates and writes one outbox event; the same key replays 200 with the same row and no new event", async () => {
		const key = crypto.randomUUID();
		const first = await create({
			key,
			body: announcementBody({ title: "Replay test" }),
		});
		expect(first.status).toBe(201);
		const { announcement: created } = (await first.json()) as {
			announcement: { id: string; title: string };
		};
		expect(created.title).toBe("Replay test");

		const replay = await create({
			key,
			body: announcementBody({ title: "Replay test" }),
		});
		expect(replay.status).toBe(200);
		expect(
			((await replay.json()) as { announcement: { id: string } }).announcement
				.id,
		).toBe(created.id);

		// Owner read scoped to coproperty A (FORCE RLS applies to the owner too, so the scope is set explicitly).
		const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.select({ type: eventStore.type })
				.from(eventStore)
				.where(eq(eventStore.streamId, `announcement:${created.id}`)),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.type).toBe(NOTICE_PUBLISHED_EVENT);
	});

	test("T-9: same key with a different body answers 409 idempotencyKeyReused", async () => {
		const key = crypto.randomUUID();
		expect(
			(await create({ key, body: announcementBody({ title: "Uno" }) })).status,
		).toBe(201);
		const other = await create({
			key,
			body: announcementBody({ title: "Dos" }),
		});
		expect(other.status).toBe(409);
		expect(await other.json()).toMatchObject({
			error: "idempotency_key_reused",
		});
	});

	test("concurrent duplicate requests with one key yield one row: one 201 and one 200 with the same id", async () => {
		const key = crypto.randomUUID();
		const body = announcementBody({ title: "Concurrente HTTP" });
		const [a, b] = await Promise.all([
			create({ key, body }),
			create({ key, body }),
		]);
		const statuses = [a.status, b.status].sort();
		expect(statuses).toEqual([200, 201]);
		const ja = (await a.json()) as { announcement: { id: string } };
		const jb = (await b.json()) as { announcement: { id: string } };
		expect(ja.announcement.id).toBe(jb.announcement.id);
	});

	test("T-1: tenant B sees no A announcements and gets 403 when naming A through the header", async () => {
		const made = await create({ body: announcementBody({ title: "Solo A" }) });
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};

		const listB = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_BETA,
			{ copropertyId: DEV_COPROPERTY_B },
		);
		expect(listB.status).toBe(200);
		const itemsB = ((await listB.json()) as { items: Array<{ id: string }> })
			.items;
		expect(itemsB.some((i) => i.id === row.id)).toBe(false);

		const crossHeader = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_BETA,
			{ copropertyId: DEV_COPROPERTY_A },
		);
		expect(crossHeader.status).toBe(403);
	});

	test("T-1: an admin of A cannot write into B over HTTP (403 forbidden_coproperty, no row in B)", async () => {
		const res = await call(
			"POST",
			"/v1/communications/announcements",
			DEV_USER_ALPHA,
			{
				body: announcementBody({ title: "Escrita cruzada" }),
				key: "cross-write-key-0001",
				copropertyId: DEV_COPROPERTY_B,
			},
		);
		expect(res.status).toBe(403);
		expect(await res.json()).toMatchObject({ error: "forbidden_coproperty" });

		const listB = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_BETA,
			{ copropertyId: DEV_COPROPERTY_B },
		);
		const itemsB = ((await listB.json()) as { items: Array<{ title: string }> })
			.items;
		expect(itemsB.some((i) => i.title === "Escrita cruzada")).toBe(false);
	});

	test("the list returns announcements of the caller's coproperty to a resident member", async () => {
		const made = await create({
			body: announcementBody({ title: "Visible para residente" }),
		});
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};
		const list = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_ZETA,
		);
		expect(list.status).toBe(200);
		const items = (
			(await list.json()) as { items: Array<{ id: string; title: string }> }
		).items;
		expect(items.some((i) => i.id === row.id)).toBe(true);
		expect(JSON.stringify(items)).not.toContain("created_by");
	});
	test("admin_ph may publish a crisis with physical_safety, justification and a second member as approver: 201, one event, approver recorded", async () => {
		const key = crypto.randomUUID();
		const crisis = {
			layer: "crisis",
			title: "Evacuación",
			crisisCategory: "physical_safety",
			justification: "Fuga de gas en el sótano",
			approverId: DEV_USER_GAMMA,
		};
		const res = await create({
			key,
			body: announcementBody(crisis),
		});
		expect(res.status).toBe(201);
		const { announcement: created } = (await res.json()) as {
			announcement: { id: string; layer: string; approved_by: string | null };
		};
		expect(created.layer).toBe("crisis");
		expect(created.approved_by).toBe(DEV_USER_GAMMA);

		// The creator is stored separately from the approver: created_by is never the approval.
		const [stored] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.select({ approvedBy: announcement.approvedBy, createdBy: announcement.createdBy })
				.from(announcement)
				.where(eq(announcement.id, created.id)),
		);
		expect(stored).toEqual({ approvedBy: DEV_USER_GAMMA, createdBy: DEV_USER_ALPHA });

		const replay = await create({
			key,
			body: announcementBody(crisis),
		});
		expect(replay.status).toBe(200);
		const rows = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.select({ type: eventStore.type })
				.from(eventStore)
				.where(eq(eventStore.streamId, `announcement:${created.id}`)),
		);
		expect(rows).toHaveLength(1);
	});

	test("F-08: the crisis approver must be another authorized member of the same coproperty", async () => {
		const crisis = (approverId: string) =>
			announcementBody({
				layer: "crisis",
				crisisCategory: "physical_safety",
				justification: "Incendio",
				approverId,
			});
		const cases: Array<[string, string]> = [
			[DEV_USER_ALPHA, "approver_is_publisher"],
			[DEV_USER_BETA, "approver_not_authorized"],
			[DEV_USER_ZETA, "approver_not_authorized"],
			["00000000-0000-4000-8000-0000000000ff", "approver_not_authorized"],
		];
		for (const [approverId, code] of cases) {
			const res = await create({ body: crisis(approverId) });
			expect(res.status).toBe(422);
			expect(await res.json()).toMatchObject({ error: code });
		}
	});

	test("an announcement published in the future is hidden from residents and visible to admin_ph", async () => {
		const id = crypto.randomUUID();
		await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx.insert(announcement).values({
				id,
				copropertyId: DEV_COPROPERTY_A,
				layer: "informativo",
				title: "Programado",
				body: "Se publica después.",
				audience: sql`${JSON.stringify({ kind: "conjunto" })}::text::jsonb`,
				createdBy: DEV_USER_ALPHA,
				publishedAt: new Date(Date.now() + 86_400_000),
				idempotencyKey: `future-${id}`,
				requestFingerprint: `future-${id}`,
			}),
		);
		const asResident = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_ZETA,
		);
		const residentItems = (
			(await asResident.json()) as { items: Array<{ id: string }> }
		).items;
		expect(residentItems.some((i) => i.id === id)).toBe(false);

		const asAdmin = await call(
			"GET",
			"/v1/communications/announcements",
			DEV_USER_ALPHA,
		);
		const adminItems = (
			(await asAdmin.json()) as { items: Array<{ id: string }> }
		).items;
		expect(adminItems.some((i) => i.id === id)).toBe(true);
	});

	test("POST /:id/read: resident marks 204, a repeat stays 204 and writes one read event; foreign id is 404", async () => {
		const made = await create({ body: announcementBody({ title: "Lectura" }) });
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};

		const first = await call(
			"POST",
			`/v1/communications/announcements/${row.id}/read`,
			DEV_USER_ZETA,
		);
		expect(first.status).toBe(204);
		expect(await first.text()).toBe("");

		const repeat = await call(
			"POST",
			`/v1/communications/announcements/${row.id}/read`,
			DEV_USER_ZETA,
		);
		expect(repeat.status).toBe(204);

		const foreign = await call(
			"POST",
			`/v1/communications/announcements/${crypto.randomUUID()}/read`,
			DEV_USER_ZETA,
		);
		expect(foreign.status).toBe(404);

		// Cross-tenant: the same mark from B on A's announcement is 404, and B writes nothing.
		const cross = await call(
			"POST",
			`/v1/communications/announcements/${row.id}/read`,
			DEV_USER_BETA,
			{ copropertyId: DEV_COPROPERTY_B },
		);
		expect(cross.status).toBe(404);

		const reads = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.select({ type: eventStore.type, actor: eventStore.actorUserId })
				.from(eventStore)
				.where(eq(eventStore.streamId, `announcement:${row.id}`)),
		);
		const readEvents = reads.filter((r) => r.type === NOTICE_READ_EVENT);
		expect(readEvents).toHaveLength(1);
		expect(readEvents[0]?.actor).toBe(DEV_USER_ZETA);
	});

	test("POST /:id/read: concurrent marks race on one stream; each reader gets exactly one read event and all answer 204", async () => {
		const made = await create({ body: announcementBody({ title: "Carrera de lectura" }) });
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};

		// Two readers, several marks each, fired together: the stream version moves under every writer, so the
		// loser of each race retries and sees the winner's read event instead of writing a second one.
		const marks = [DEV_USER_ZETA, DEV_USER_ZETA, DEV_USER_ZETA, DEV_USER_ALPHA, DEV_USER_ALPHA];
		const responses = await Promise.all(
			marks.map((userId) => call("POST", `/v1/communications/announcements/${row.id}/read`, userId)),
		);
		expect(responses.map((r) => r.status)).toEqual([204, 204, 204, 204, 204]);

		const reads = await ownerTx(DEV_COPROPERTY_A, (tx) =>
			tx
				.select({ type: eventStore.type, actor: eventStore.actorUserId })
				.from(eventStore)
				.where(eq(eventStore.streamId, `announcement:${row.id}`)),
		);
		const readActors = reads
			.filter((r) => r.type === NOTICE_READ_EVENT)
			.map((r) => r.actor)
			.sort();
		expect(readActors).toEqual([DEV_USER_ALPHA, DEV_USER_ZETA].sort());
	});

	test("GET /:id/deliveries: admin sees the in-app read receipt; a resident gets 403; unknown id 404", async () => {
		const made = await create({ body: announcementBody({ title: "Recibos" }) });
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};
		await call(
			"POST",
			`/v1/communications/announcements/${row.id}/read`,
			DEV_USER_ZETA,
		);

		const asAdmin = await call(
			"GET",
			`/v1/communications/announcements/${row.id}/deliveries`,
			DEV_USER_ALPHA,
		);
		expect(asAdmin.status).toBe(200);
		// `reads` are read receipts; `attempts` are per-channel delivery rows (none recorded in this flow).
		const parsed = announcementDeliveriesResponseSchema.parse(await asAdmin.json());
		const items = parsed.reads;
		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({ channel: "in-app", user_id: DEV_USER_ZETA });
		expect(parsed.attempts).toEqual([]);

		const asResident = await call(
			"GET",
			`/v1/communications/announcements/${row.id}/deliveries`,
			DEV_USER_ZETA,
		);
		expect(asResident.status).toBe(403);

		const unknown = await call(
			"GET",
			`/v1/communications/announcements/${crypto.randomUUID()}/deliveries`,
			DEV_USER_ALPHA,
		);
		expect(unknown.status).toBe(404);

		// Cross-tenant: admin of B cannot see A's receipts (403 from the header guard).
		const cross = await call(
			"GET",
			`/v1/communications/announcements/${row.id}/deliveries`,
			DEV_USER_BETA,
			{ copropertyId: DEV_COPROPERTY_A },
		);
		expect(cross.status).toBe(403);
	});

	test("#561: GET /:id/deliveries returns the persisted attempts of every channel", async () => {
		const made = await create({ body: announcementBody({ title: "Intentos por canal" }) });
		const { announcement: row } = (await made.json()) as {
			announcement: { id: string };
		};
		const requestId = crypto.randomUUID();
		await ownerTx(DEV_COPROPERTY_A, async (tx) => {
			await tx.insert(notificationRequest).values({
				id: requestId,
				copropertyId: DEV_COPROPERTY_A,
				countryCode: "CO",
				category: "operativa",
				dedupeKey: `test:${requestId}`,
				sourceEventId: crypto.randomUUID(),
				announcementId: row.id,
			});
			await tx.insert(deliveryAttempt).values([
				{
					copropertyId: DEV_COPROPERTY_A,
					countryCode: "CO",
					requestId,
					recipientId: DEV_USER_ZETA,
					channel: "in-app",
					status: "delivered",
					providerRef: `in-app:${requestId}:${DEV_USER_ZETA}`,
				},
				{
					copropertyId: DEV_COPROPERTY_A,
					countryCode: "CO",
					requestId,
					recipientId: DEV_USER_ZETA,
					channel: "push",
					status: "sent",
					providerRef: `push:${requestId}:sub-1`,
				},
				{
					copropertyId: DEV_COPROPERTY_A,
					countryCode: "CO",
					requestId,
					recipientId: DEV_USER_ZETA,
					channel: "email",
					status: "queued",
					providerRef: `email:${requestId}:${DEV_USER_ZETA}`,
				},
			]);
		});
		const res = await call(
			"GET",
			`/v1/communications/announcements/${row.id}/deliveries`,
			DEV_USER_ALPHA,
		);
		expect(res.status).toBe(200);
		const parsed = announcementDeliveriesResponseSchema.parse(await res.json());
		expect(parsed.attempts.map((a) => a.channel).sort()).toEqual(["email", "in-app", "push"]);
		expect(parsed.attempts.find((a) => a.channel === "push")).toMatchObject({
			recipient_id: DEV_USER_ZETA,
			status: "sent",
		});
	});
});
