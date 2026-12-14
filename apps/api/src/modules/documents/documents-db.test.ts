// M16 documentos y contratos against a real Postgres (docs/specs/modulos/M16-documentos-contratos.md §10, T-1..T-12).
// Needs TEST_DATABASE_URL with migration 0057 applied. Without it the whole file is skipped.
//
// Data lives in the dev coproperties (DEV_COPROPERTY_A / _B) because the handler tests authenticate through the dev
// memberships. The access log is append-only (trigger), so rows cannot be cleaned up: every assertion is scoped to the
// ids created in the test, never to a global count.
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
	approval,
	approvalConsumption,
	approvalRecord,
	documentAccessLog,
	documentAssets,
	documentDownloadGrants,
	documentFolders,
	documentPublications,
	documentSignatureRequests,
	documentVersions,
	eventStore,
} from "../../db/schema.ts";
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
import {
	type DbTx,
	runInRequestTx,
	withTenantContext,
} from "../../tenant/rls.ts";
import type { TenantContext } from "../../tenant/types.ts";
import {
	handleAccessLog,
	handleAddVersion,
	handleApprove,
	handleArchive,
	handleCreateAsset,
	handleDeleteAsset,
	handleDownload,
	handleDriveLink,
	handleFile,
	handleGetAsset,
	handleListAssets,
	handlePublish,
	handleSignatureRequest,
	handleSubmitReview,
} from "./handlers.ts";
import {
	addVersion,
	approveAsset,
	archiveAsset,
	CategoryNotPublishableError,
	createAsset,
	DocumentNotFoundError,
	getAsset,
	grantDownload,
	HashMismatchError,
	IdempotencyConflictError,
	InvalidTransitionError,
	JurisdictionRuleMissingError,
	listAccessLog,
	listAssets,
	listFolders,
	publishAsset,
	QuorumNotMetError,
	redeemDownloadGrant,
	returnToDraft,
	sha256Hex,
	softDeleteAsset,
	submitForReview,
	type UploadInput,
} from "./service.ts";
import {
	FilesystemDocumentStorage,
	setDocumentStorage,
	signGrant,
} from "./storage.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const CO_A = DEV_COPROPERTY_A;
const CO_B = DEV_COPROPERTY_B;

// ---- contexts ---------------------------------------------------------------------------------------------------------------

function ctx(
	copropertyId: string,
	userId: string,
	roles: string[],
): TenantContext {
	return {
		userId,
		managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
		copropertyId,
		roles: roles as TenantContext["roles"],
	};
}
const admin = (co: string) => ctx(co, DEV_USER_ALPHA, ["admin_ph"]);
const secretario = (co: string) =>
	ctx(co, DEV_USER_EPSILON, ["secretario_consejo"]);
const consejero = (co: string) => ctx(co, DEV_USER_GAMMA, ["consejero"]);
const presidente = (co: string) =>
	ctx(co, DEV_USER_GAMMA, ["presidente_consejo"]);
const resident = (co: string) => ctx(co, DEV_USER_ZETA, ["residente"]);
const director = (co: string) => ctx(co, DEV_USER_ETA, ["director"]);

/** Request body accepted by the Fetch Request constructor (the DOM lib is not in this tsconfig). */
type Body = string | FormData | undefined;

// ---- helpers ------------------------------------------------------------------------------------------------------------------

const uid = () => crypto.randomUUID();
const bytesOf = (text: string) => new TextEncoder().encode(`%PDF-1.4 ${text}`);

function input(
	bytes: Uint8Array,
	extra: Partial<UploadInput> = {},
): UploadInput {
	return {
		bytes,
		clientSha256: sha256Hex(bytes),
		mimeType: "application/pdf",
		fileName: "doc.pdf",
		idempotencyKey: null,
		...extra,
	};
}

async function uploadAs(
	c: TenantContext,
	category: "GOV" | "REG" | "LEG" | "FIN" | "PRV" | "INS" | "SST",
	title: string,
) {
	const { value } = await createAsset(c, {
		...input(bytesOf(uid())),
		category,
		title,
	});
	return value;
}

/**
 * An M36 approval row in the coproperty, in the given status. The document never writes this table. The row is removed in
 * afterAll: other suites list the dev approvals and must not see these (approval has no append-only trigger, and
 * document_asset.approval_id has no foreign key, so the removal breaks nothing).
 */
const createdApprovals: { co: string; id: string }[] = [];
async function approvalRow(
	co: string,
	status: "pending" | "approved" | "rejected" = "approved",
	moduleRef = "M36",
	subjectId: string | null = null,
): Promise<string> {
	const id = `apr-${uid()}`;
	await ownerTx(co, (tx) =>
		tx.insert(approval).values({
			id,
			copropertyId: co,
			title: "Acta de consejo",
			quorum: "double",
			votesRequired: 2,
			status,
			moduleRef,
			subjectType: subjectId ? "document_asset" : null,
			subjectId,
		}),
	);
	createdApprovals.push({ co, id });
	return id;
}

/** Upload, submit, approve (through M36) and publish. Returns the asset and its approval id. */
async function publishedAsset(
	co: string,
	category: "GOV" | "REG" | "PRV" | "INS" | "SST",
	title: string,
) {
	const asset = await uploadAs(admin(co), category, title);
	await submitForReview(admin(co), asset.id);
	const apr = await approvalRow(co, "approved", "M36", asset.id);
	await approveAsset(consejero(co), asset.id, apr);
	const pub = await publishAsset(
		secretario(co),
		asset.id,
		asset.currentVersion!.id,
	);
	return { asset, pub, approvalId: apr };
}

async function rowsOwner<T>(
	co: string,
	q: (tx: DbTx) => Promise<T[]>,
): Promise<T[]> {
	return ownerTx(co, (tx) => q(tx));
}

async function errorText(p: Promise<unknown>): Promise<string> {
	try {
		await p;
		return "";
	} catch (err) {
		const cause = (err as { cause?: unknown })?.cause;
		return `${String(err)} ${cause ? String(cause) : ""}`;
	}
}

function req(
	method: string,
	path: string,
	userId: string,
	co: string,
	body?: Body,
	headers: Record<string, string> = {},
): Request {
	return new Request(`http://localhost${path}`, {
		method,
		headers: { "x-dev-user-id": userId, "x-coproperty-id": co, ...headers },
		body,
	});
}

function uploadForm(opts: {
	category?: string;
	title?: string;
	bytes: Uint8Array;
	sha?: string;
	mime?: string;
}): FormData {
	const form = new FormData();
	form.append(
		"file",
		new File([opts.bytes], "doc.pdf", { type: opts.mime ?? "application/pdf" }),
	);
	form.append("sha256", opts.sha ?? sha256Hex(opts.bytes));
	// Bun does not keep File.type across a FormData round trip, so the declared type travels in mime_type (handlers.ts:107).
	if (opts.mime !== undefined) form.append("mime_type", opts.mime);
	if (opts.category !== undefined) form.append("category", opts.category);
	if (opts.title !== undefined) form.append("title", opts.title);
	return form;
}

// ---- fixtures -------------------------------------------------------------------------------------------------------------------

let storageDir: string;
let storageParent: string;
const MX_CO = uid(); // a coproperty whose country has no document package (T-6)

describe.skipIf(!DB_TESTS)(
	"M16 documentos (Postgres): T-1..T-12, approval, LEG/FIN gate, RLS",
	() => {
		beforeAll(async () => {
			storageParent = await mkdtemp(join(tmpdir(), "gestiaph-m16-db-"));
			storageDir = join(storageParent, "documents");
			// Filesystem adapter by default. With DOCUMENT_S3_BUCKET set the suite runs against the configured S3 adapter instead.
			if (!process.env.DOCUMENT_S3_BUCKET)
				setDocumentStorage(new FilesystemDocumentStorage(storageDir));
			await ownerInsertManagementCompanies({
				id: DEV_MANAGEMENT_COMPANY_ID,
				legalName: "Administradora Dev S.A.S.",
			});
			await ownerInsertCoproperties([
				{
					id: CO_A,
					managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
					displayName: "Conjunto Dev A",
					countryCode: "CO",
				},
				{
					id: CO_B,
					managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
					displayName: "Conjunto Dev B",
					countryCode: "CO",
				},
				{
					id: MX_CO,
					managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
					displayName: "Conjunto MX",
					countryCode: "MX",
				},
			]);
			// Heal leftovers of an earlier run that was interrupted before afterAll: this file's approval ids all start with apr-.
			for (const co of [CO_A, CO_B]) {
				await ownerTx(co, async (tx) => {
					await tx.execute(
						sql`delete from approval_consumption where coproperty_id = ${co}::uuid and approval_id like 'apr-%'`,
					);
					await tx.execute(
						sql`delete from approval_record where coproperty_id = ${co}::uuid and approval_id like 'apr-%'`,
					);
					await tx
						.delete(approval)
						.where(
							and(
								eq(approval.copropertyId, co),
								sql`${approval.id} like 'apr-%'`,
							),
						);
				});
			}
		});

		afterAll(async () => {
			setDocumentStorage(null);
			await rm(storageParent, { recursive: true, force: true });
			for (const { co, id } of createdApprovals) {
				await ownerTx(co, async (tx) => {
					await tx
						.delete(approvalConsumption)
						.where(and(eq(approvalConsumption.copropertyId, co), eq(approvalConsumption.approvalId, id)));
					await tx
						.delete(approvalRecord)
						.where(and(eq(approvalRecord.copropertyId, co), eq(approvalRecord.approvalId, id)));
					await tx
						.delete(approval)
						.where(and(eq(approval.copropertyId, co), eq(approval.id, id)));
				});
			}
		});

		// ---- T-1 -------------------------------------------------------------------------------------------------------------------------

		test("T-1 (RN-10, US-3): a resident sees only the published assets of their coproperty", async () => {
			const pubA = await publishedAsset(CO_A, "GOV", `T1 publicada ${uid()}`);
			const draftA = await uploadAs(admin(CO_A), "GOV", `T1 borrador ${uid()}`);
			const pubB = await publishedAsset(CO_B, "GOV", `T1 publicada B ${uid()}`);

			const { items } = await listAssets(resident(CO_A), {
				limit: 100,
				offset: 0,
			});
			const ids = items.map((i) => i.id);
			expect(ids).toContain(pubA.asset.id);
			expect(ids).not.toContain(draftA.id);
			expect(ids).not.toContain(pubB.asset.id);
			expect(items.every((i) => i.status === "published")).toBe(true);
			expect(
				items.some((i) => i.category === "LEG" || i.category === "FIN"),
			).toBe(false);

			await expect(getAsset(resident(CO_A), draftA.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			await expect(
				getAsset(resident(CO_A), pubB.asset.id),
			).rejects.toBeInstanceOf(DocumentNotFoundError);
			await expect(
				grantDownload(resident(CO_A), draftA.id),
			).rejects.toBeInstanceOf(DocumentNotFoundError);

			const folders = await listFolders(resident(CO_A));
			expect(folders.map((f) => f.id)).toContain(pubA.asset.folderId);
			expect(
				folders.some((f) => f.category === "LEG" || f.category === "FIN"),
			).toBe(false);

			const fromB = await listAssets(resident(CO_B), { limit: 100, offset: 0 });
			expect(fromB.items.map((i) => i.id)).toContain(pubB.asset.id);
			expect(fromB.items.map((i) => i.id)).not.toContain(pubA.asset.id);
		});

		test("T-1 over HTTP: the resident list route hides the draft of the same coproperty", async () => {
			const draft = await uploadAs(
				admin(CO_A),
				"REG",
				`T1 http borrador ${uid()}`,
			);
			const res = await handleListAssets(
				req("GET", "/v1/documents/assets?limit=100", DEV_USER_ZETA, CO_A),
			);
			expect(res.status).toBe(200);
			const body = (await res.json()) as { items: { id: string }[] };
			expect(body.items.map((i) => i.id)).not.toContain(draft.id);
		});

		// ---- T-2 -------------------------------------------------------------------------------------------------------------------------

		test("T-2 (RN-4): a client hash that differs from the bytes is 422 and writes no asset", async () => {
			const title = `T2 hash ${uid()}`;
			const bytes = bytesOf("contenido");
			await expect(
				createAsset(admin(CO_A), {
					...input(bytes, { clientSha256: "f".repeat(64) }),
					category: "GOV",
					title,
				}),
			).rejects.toBeInstanceOf(HashMismatchError);
			const rows = await rowsOwner(CO_A, (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.title, title)),
			);
			expect(rows).toHaveLength(0);
		});

		test("T-2 on a new version: a wrong hash is 422 and no version row is written", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T2 version ${uid()}`);
			await expect(
				addVersion(
					admin(CO_A),
					asset.id,
					input(bytesOf("v2"), { clientSha256: "0".repeat(64) }),
				),
			).rejects.toBeInstanceOf(HashMismatchError);
			const versions = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentVersions)
					.where(eq(documentVersions.assetId, asset.id)),
			);
			expect(versions).toHaveLength(1);
		});

		test("T-2 over HTTP: hash mismatch answers 422 hash_mismatch and stores nothing", async () => {
			const title = `T2 http ${uid()}`;
			const bytes = bytesOf("http");
			const res = await handleCreateAsset(
				req(
					"POST",
					"/v1/documents/assets",
					DEV_USER_ALPHA,
					CO_A,
					uploadForm({ category: "GOV", title, bytes, sha: "e".repeat(64) }),
				),
			);
			expect(res.status).toBe(422);
			expect(((await res.json()) as { error: string }).error).toBe(
				"hash_mismatch",
			);
			const rows = await rowsOwner(CO_A, (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.title, title)),
			);
			expect(rows).toHaveLength(0);
		});

		// ---- T-3 -------------------------------------------------------------------------------------------------------------------------

		test("T-3 (RN-2): published -> draft is rejected by submit, return, approve and publish; status does not change", async () => {
			const { asset, pub } = await publishedAsset(CO_A, "GOV", `T3 ${uid()}`);
			await expect(
				submitForReview(admin(CO_A), asset.id),
			).rejects.toBeInstanceOf(InvalidTransitionError);
			await expect(returnToDraft(admin(CO_A), asset.id)).rejects.toBeInstanceOf(
				InvalidTransitionError,
			);
			await expect(
				approveAsset(consejero(CO_A), asset.id, await approvalRow(CO_A)),
			).rejects.toBeInstanceOf(InvalidTransitionError);
			await expect(
				publishAsset(secretario(CO_A), asset.id, asset.currentVersion!.id),
			).rejects.toBeInstanceOf(InvalidTransitionError);
			expect((await getAsset(admin(CO_A), asset.id)).status).toBe("published");
			expect(pub.assetId).toBe(asset.id);
		});

		// KNOWN DEVIATION (see the M16 report): a new version on a published asset is accepted and moves it to draft
		// (service.ts addVersion via rules.ts:130). Spec T-3 expects 409. This pins the current behaviour until decided.
		test("KNOWN DEVIATION T-3: a new version on a published asset moves it to draft (spec says 409)", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T3 dev ${uid()}`);
			await addVersion(admin(CO_A), asset.id, input(bytesOf("nueva version")));
			expect((await getAsset(admin(CO_A), asset.id)).status).toBe("draft");
		});

		// ---- T-5 -------------------------------------------------------------------------------------------------------------------------

		test("T-5 (RN-8, Q-1): with the G-LEGAL-ESIGN gate closed, a signature request is 409 and creates no envelope", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T5 ${uid()}`);
			const path = `/v1/documents/assets/${asset.id}/signature-requests`;
			const before = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentSignatureRequests)
					.where(
						eq(documentSignatureRequests.versionId, asset.currentVersion!.id),
					),
			);
			const original = process.env.DOCUMENT_ESIGN_GATE_OPEN;
			delete process.env.DOCUMENT_ESIGN_GATE_OPEN;
			try {
				const res = await handleSignatureRequest(
					req(
						"POST",
						path,
						DEV_USER_ALPHA,
						CO_A,
						JSON.stringify({ version_id: asset.currentVersion!.id }),
						{ "content-type": "application/json" },
					),
					asset.id,
				);
				expect(res.status).toBe(409);
				expect(((await res.json()) as { error: string }).error).toBe(
					"signature_gate_closed",
				);
				const after = await rowsOwner(CO_A, (tx) =>
					tx
						.select()
						.from(documentSignatureRequests)
						.where(
							eq(documentSignatureRequests.versionId, asset.currentVersion!.id),
						),
				);
				expect(after.length).toBe(before.length);
				const director403 = await handleSignatureRequest(
					req("POST", path, DEV_USER_ETA, CO_A, "{}"),
					asset.id,
				);
				expect(director403.status).toBe(403);
			} finally {
				if (original === undefined) delete process.env.DOCUMENT_ESIGN_GATE_OPEN;
				else process.env.DOCUMENT_ESIGN_GATE_OPEN = original;
			}
		});

		test("T-5 control: with the gate open the route fails closed with 501 (the M36 envelope flow does not exist yet)", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T5 open ${uid()}`);
			const original = process.env.DOCUMENT_ESIGN_GATE_OPEN;
			process.env.DOCUMENT_ESIGN_GATE_OPEN = "true";
			try {
				const res = await handleSignatureRequest(
					req(
						"POST",
						`/v1/documents/assets/${asset.id}/signature-requests`,
						DEV_USER_ALPHA,
						CO_A,
						"{}",
					),
					asset.id,
				);
				expect(res.status).toBe(501);
				const envelopes = await rowsOwner(CO_A, (tx) =>
					tx
						.select()
						.from(documentSignatureRequests)
						.where(
							eq(documentSignatureRequests.versionId, asset.currentVersion!.id),
						),
				);
				expect(envelopes).toHaveLength(0);
			} finally {
				if (original === undefined) delete process.env.DOCUMENT_ESIGN_GATE_OPEN;
				else process.env.DOCUMENT_ESIGN_GATE_OPEN = original;
			}
		});

		// ---- T-6 -------------------------------------------------------------------------------------------------------------------------

		test("T-6 (§8 pacote): a coproperty whose country has no package gets 422 and no asset; no CO default is applied", async () => {
			const title = `T6 ${uid()}`;
			const mx = ctx(MX_CO, DEV_USER_ALPHA, ["admin_ph"]);
			await expect(
				createAsset(mx, { ...input(bytesOf("mx")), category: "GOV", title }),
			).rejects.toBeInstanceOf(JurisdictionRuleMissingError);
			const rows = await rowsOwner(MX_CO, (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.title, title)),
			);
			expect(rows).toHaveLength(0);
			// Negative control: the same call in a CO coproperty succeeds, so the refusal is about the country and not the fixture.
			const ok = await uploadAs(admin(CO_A), "GOV", `T6 control ${uid()}`);
			expect(ok.status).toBe("draft");
		});

		// ---- T-7 -------------------------------------------------------------------------------------------------------------------------

		test("T-7 (RN-6): the Drive link answers 409 google_not_connected and writes no document row or bytes", async () => {
			const before = await rowsOwner(CO_A, (tx) =>
				tx.select({ id: documentAssets.id }).from(documentAssets),
			);
			const res = await handleDriveLink(
				req(
					"POST",
					"/v1/documents/drive-links",
					DEV_USER_ETA,
					CO_A,
					JSON.stringify({ drive_file_id: "abc" }),
					{ "content-type": "application/json" },
				),
			);
			expect(res.status).toBe(409);
			expect(((await res.json()) as { error: string }).error).toBe(
				"google_not_connected",
			);
			const after = await rowsOwner(CO_A, (tx) =>
				tx.select({ id: documentAssets.id }).from(documentAssets),
			);
			expect(after.length).toBe(before.length);
			const notDirector = await handleDriveLink(
				req("POST", "/v1/documents/drive-links", DEV_USER_ALPHA, CO_A, "{}"),
			);
			expect(notDirector.status).toBe(403);
		});

		// ---- T-8 -------------------------------------------------------------------------------------------------------------------------

		test("T-8 (RN-3): soft delete hides the asset everywhere and keeps its versions", async () => {
			const asset = await uploadAs(admin(CO_A), "REG", `T8 ${uid()}`);
			await addVersion(admin(CO_A), asset.id, input(bytesOf("segunda")));
			await softDeleteAsset(admin(CO_A), asset.id);

			await expect(getAsset(admin(CO_A), asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			expect(
				(await listAssets(admin(CO_A), { limit: 100, offset: 0 })).items.map(
					(i) => i.id,
				),
			).not.toContain(asset.id);
			await expect(grantDownload(admin(CO_A), asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			await expect(
				softDeleteAsset(admin(CO_A), asset.id),
			).rejects.toBeInstanceOf(DocumentNotFoundError);

			const versions = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentVersions)
					.where(eq(documentVersions.assetId, asset.id)),
			);
			expect(versions).toHaveLength(2);
			const [row] = await rowsOwner(CO_A, (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.id, asset.id)),
			);
			expect(row?.deletedAt).not.toBeNull();
		});

		test("T-8 over HTTP: DELETE by admin_ph is 204 and the asset disappears from GET; a consejero gets 403", async () => {
			const asset = await uploadAs(admin(CO_A), "REG", `T8 http ${uid()}`);
			const forbidden = await handleDeleteAsset(
				req("DELETE", `/v1/documents/assets/${asset.id}`, DEV_USER_GAMMA, CO_A),
				asset.id,
			);
			expect(forbidden.status).toBe(403);
			const gone = await handleDeleteAsset(
				req("DELETE", `/v1/documents/assets/${asset.id}`, DEV_USER_ALPHA, CO_A),
				asset.id,
			);
			expect(gone.status).toBe(204);
			const get = await handleGetAsset(
				req("GET", `/v1/documents/assets/${asset.id}`, DEV_USER_ALPHA, CO_A),
				asset.id,
			);
			expect(get.status).toBe(404);
		});

		// ---- T-9 -------------------------------------------------------------------------------------------------------------------------

		test("T-9 (RN-11): a download writes document_access_log for the actor in the same transaction", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T9 ${uid()}`);
			const grant = await grantDownload(admin(CO_A), asset.id);
			// Single-use grant URL: /v1/documents/files/<coproperty>/<grant>?expires&sig&asset&version&actor
			const granted = new URL(`http://localhost${grant.url}`);
			expect(granted.pathname).toMatch(
				new RegExp(`^/v1/documents/files/${CO_A}/[0-9a-f-]{36}$`),
			);
			expect(granted.searchParams.get("asset")).toBe(asset.id);
			expect(granted.searchParams.get("version")).toBe(grant.versionId);
			const logs = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAccessLog)
					.where(eq(documentAccessLog.assetId, asset.id)),
			);
			expect(logs).toHaveLength(1);
			expect(logs[0]).toMatchObject({
				action: "download",
				actorUserId: DEV_USER_ALPHA,
				versionId: grant.versionId,
			});
		});

		test("T-9: a resident download of the published version is logged with the resident as actor", async () => {
			const { asset } = await publishedAsset(CO_A, "PRV", `T9 res ${uid()}`);
			await grantDownload(resident(CO_A), asset.id);
			const logs = await listAccessLog(director(CO_A), asset.id, {
				limit: 10,
				offset: 0,
			});
			expect(logs.items.map((l) => l.actorUserId)).toContain(DEV_USER_ZETA);
		});

		test("T-9: if the request fails after the download was granted, the log row rolls back with it", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T9 rollback ${uid()}`);
			const before = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAccessLog)
					.where(eq(documentAccessLog.assetId, asset.id)),
			);
			await expect(
				runInRequestTx(async () => {
					await grantDownload(admin(CO_A), asset.id);
					throw new Error("request aborted after the grant");
				}),
			).rejects.toThrow("request aborted after the grant");
			const after = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAccessLog)
					.where(eq(documentAccessLog.assetId, asset.id)),
			);
			expect(after.length).toBe(before.length);
		});

		test("T-9 append-only: UPDATE and DELETE on document_access_log fail for the app role and for the owner", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T9 append ${uid()}`);
			await grantDownload(admin(CO_A), asset.id);
			const logs = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAccessLog)
					.where(eq(documentAccessLog.assetId, asset.id)),
			);
			expect(logs.length).toBeGreaterThan(0); // non-vacuous: the trigger only fires on matching rows

			const appUpdate = await errorText(
				withTenantContext(admin(CO_A), (tx) =>
					tx
						.update(documentAccessLog)
						.set({ action: "view" })
						.where(eq(documentAccessLog.assetId, asset.id)),
				),
			);
			const appDelete = await errorText(
				withTenantContext(admin(CO_A), (tx) =>
					tx
						.delete(documentAccessLog)
						.where(eq(documentAccessLog.assetId, asset.id)),
				),
			);
			expect(appUpdate).toMatch(/permission denied|append-only/);
			expect(appDelete).toMatch(/permission denied|append-only/);

			const ownerUpdate = await errorText(
				ownerTx(CO_A, (tx) =>
					tx
						.update(documentAccessLog)
						.set({ action: "view" })
						.where(eq(documentAccessLog.assetId, asset.id)),
				),
			);
			const ownerDelete = await errorText(
				ownerTx(CO_A, (tx) =>
					tx
						.delete(documentAccessLog)
						.where(eq(documentAccessLog.assetId, asset.id)),
				),
			);
			expect(ownerUpdate).toMatch(/append-only/);
			expect(ownerDelete).toMatch(/append-only/);

			const stillThere = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAccessLog)
					.where(eq(documentAccessLog.assetId, asset.id)),
			);
			expect(stillThere.length).toBe(logs.length);
		});

		// ---- T-10 ------------------------------------------------------------------------------------------------------------------------

		test("T-10 (§6 Idempotency-Key): same key and same body return the same asset; a different body is 409", async () => {
			const key = `idem-${uid()}`;
			const title = `T10 ${uid()}`;
			const bytes = bytesOf("mismo cuerpo");
			const base = {
				...input(bytes, { idempotencyKey: key }),
				category: "GOV" as const,
				title,
			};
			const first = await createAsset(admin(CO_A), base);
			const second = await createAsset(admin(CO_A), base);
			expect(first.replayed).toBe(false);
			expect(second.replayed).toBe(true);
			expect(second.value.id).toBe(first.value.id);
			const rows = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentAssets)
					.where(
						and(
							eq(documentAssets.copropertyId, CO_A),
							eq(documentAssets.idempotencyKey, key),
						),
					),
			);
			expect(rows).toHaveLength(1);
			await expect(
				createAsset(admin(CO_A), { ...base, title: `${title} otro` }),
			).rejects.toBeInstanceOf(IdempotencyConflictError);
		});

		test("T-10 on a version: same key replays the same version; a different body is 409 and no duplicate row", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T10 v ${uid()}`);
			const key = `vers-${uid()}`;
			const v = input(bytesOf("version idempotente"), { idempotencyKey: key });
			const first = await addVersion(admin(CO_A), asset.id, v);
			const second = await addVersion(admin(CO_A), asset.id, v);
			expect(second.replayed).toBe(true);
			expect(second.value.id).toBe(first.value.id);
			await expect(
				addVersion(
					admin(CO_A),
					asset.id,
					input(bytesOf("otro cuerpo"), { idempotencyKey: key }),
				),
			).rejects.toBeInstanceOf(IdempotencyConflictError);
			const versions = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentVersions)
					.where(eq(documentVersions.assetId, asset.id)),
			);
			expect(versions).toHaveLength(2); // original + the one idempotent version
		});

		test("T-10 over HTTP: the replay carries idempotent-replayed and the body is unchanged", async () => {
			const key = `http-${uid()}`;
			const title = `T10 http ${uid()}`;
			const form = () =>
				uploadForm({ category: "GOV", title, bytes: bytesOf("http idem") });
			const a = await handleCreateAsset(
				req("POST", "/v1/documents/assets", DEV_USER_ALPHA, CO_A, form(), {
					"idempotency-key": key,
				}),
			);
			const b = await handleCreateAsset(
				req("POST", "/v1/documents/assets", DEV_USER_ALPHA, CO_A, form(), {
					"idempotency-key": key,
				}),
			);
			expect(a.status).toBe(201);
			expect(b.status).toBe(201);
			expect(b.headers.get("idempotent-replayed")).toBe("true");
			const idA = ((await a.json()) as { asset: { id: string } }).asset.id;
			const idB = ((await b.json()) as { asset: { id: string } }).asset.id;
			expect(idB).toBe(idA);
		});

		// ---- T-11 ------------------------------------------------------------------------------------------------------------------------

		test("T-11 (§7 outbox): a publish that rolls back leaves no publication and no document.asset.published event", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T11 ${uid()}`);
			await submitForReview(admin(CO_A), asset.id);
			await approveAsset(consejero(CO_A), asset.id, await approvalRow(CO_A, "approved", "M36", asset.id));
			const versionId = asset.currentVersion!.id;
			await expect(
				runInRequestTx(async () => {
					await publishAsset(secretario(CO_A), asset.id, versionId);
					throw new Error("request aborted after publish");
				}),
			).rejects.toThrow("request aborted after publish");

			const events = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(eventStore)
					.where(
						and(
							eq(eventStore.streamId, `document:${asset.id}`),
							eq(eventStore.type, "document.asset.published.v1"),
						),
					),
			);
			expect(events).toHaveLength(0);
			const pubs = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentPublications)
					.where(eq(documentPublications.assetId, asset.id)),
			);
			expect(pubs).toHaveLength(0);
			expect((await getAsset(admin(CO_A), asset.id)).status).toBe("approved");

			// Positive control: the committed publish emits exactly one event with the asset id in the payload.
			const pub = await publishAsset(secretario(CO_A), asset.id, versionId);
			const committed = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(eventStore)
					.where(
						and(
							eq(eventStore.streamId, `document:${asset.id}`),
							eq(eventStore.type, "document.asset.published.v1"),
						),
					),
			);
			expect(committed).toHaveLength(1);
			expect(committed[0]?.payload).toMatchObject({
				asset_id: asset.id,
				publication_id: pub.id,
				coproperty_id: CO_A,
			});
		});

		test("T-11: publishing a version that is not the current approved one changes nothing and emits nothing", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T11 wrong ${uid()}`);
			await submitForReview(admin(CO_A), asset.id);
			await approveAsset(consejero(CO_A), asset.id, await approvalRow(CO_A, "approved", "M36", asset.id));
			await expect(
				publishAsset(secretario(CO_A), asset.id, uid()),
			).rejects.toBeInstanceOf(InvalidTransitionError);
			const events = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(eventStore)
					.where(eq(eventStore.streamId, `document:${asset.id}`)),
			);
			expect(events.some((e) => e.type === "document.asset.published.v1")).toBe(
				false,
			);
		});

		test("archive: a published asset becomes archived, its publication is retired and the residents lose it", async () => {
			const { asset } = await publishedAsset(CO_A, "INS", `arch ${uid()}`);
			const archived = await archiveAsset(admin(CO_A), asset.id);
			expect(archived.status).toBe("archived");
			const pubs = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentPublications)
					.where(eq(documentPublications.assetId, asset.id)),
			);
			expect(pubs.every((p) => p.retiredAt !== null)).toBe(true);
			await expect(getAsset(resident(CO_A), asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			const events = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(eventStore)
					.where(eq(eventStore.streamId, `document:${asset.id}`)),
			);
			expect(events.some((e) => e.type === "document.asset.archived.v1")).toBe(
				true,
			);
		});

		// ---- approval through M36 --------------------------------------------------------------------------------------------------

		test("approve requires an M36 approval in the same coproperty with status approved (quorum_not_met otherwise)", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `apr ${uid()}`);
			await submitForReview(admin(CO_A), asset.id);

			await expect(
				approveAsset(consejero(CO_A), asset.id, `apr-${uid()}`),
			).rejects.toBeInstanceOf(QuorumNotMetError);
			await expect(
				approveAsset(
					consejero(CO_A),
					asset.id,
					await approvalRow(CO_A, "pending"),
				),
			).rejects.toBeInstanceOf(QuorumNotMetError);
			await expect(
				approveAsset(
					consejero(CO_A),
					asset.id,
					await approvalRow(CO_A, "rejected"),
				),
			).rejects.toBeInstanceOf(QuorumNotMetError);
			await expect(
				approveAsset(
					consejero(CO_A),
					asset.id,
					await approvalRow(CO_A, "approved", "M32"),
				),
			).rejects.toBeInstanceOf(QuorumNotMetError);
			// An approval that belongs to coproperty B cannot back a document of A.
			await expect(
				approveAsset(
					consejero(CO_A),
					asset.id,
					await approvalRow(CO_B, "approved"),
				),
			).rejects.toBeInstanceOf(QuorumNotMetError);
			expect((await getAsset(admin(CO_A), asset.id)).status).toBe("in_review");

			const good = await approvalRow(CO_A, "approved", "M36", asset.id);
			const approved = await approveAsset(consejero(CO_A), asset.id, good);
			expect(approved.status).toBe("approved");
			expect(approved.approvalId).toBe(good);
		});

		test("one approval backs one asset: reusing it for a second asset is quorum_not_met", async () => {
			const first = await uploadAs(admin(CO_A), "GOV", `apr1 ${uid()}`);
			const second = await uploadAs(admin(CO_A), "GOV", `apr2 ${uid()}`);
			const shared = await approvalRow(CO_A, "approved", "M36", first.id);
			await submitForReview(admin(CO_A), first.id);
			await approveAsset(consejero(CO_A), first.id, shared);
			// RN-13: the act consumed the approval in the generic record too, in the same transaction.
			const consumed = await ownerTx(CO_A, (tx) =>
				tx
					.select({ id: approvalConsumption.id })
					.from(approvalConsumption)
					.where(and(eq(approvalConsumption.copropertyId, CO_A), eq(approvalConsumption.approvalId, shared))),
			);
			expect(consumed).toHaveLength(1);
			await submitForReview(admin(CO_A), second.id);
			await expect(
				approveAsset(consejero(CO_A), second.id, shared),
			).rejects.toBeInstanceOf(QuorumNotMetError);
		});

		test("an approval is consumed for good: it cannot approve a later version of the same asset (RN-7)", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `apr reuse ${uid()}`);
			const shared = await approvalRow(CO_A, "approved", "M36", asset.id);
			await submitForReview(admin(CO_A), asset.id);
			await approveAsset(consejero(CO_A), asset.id, shared);
			await addVersion(admin(CO_A), asset.id, input(bytesOf(`v2 ${uid()}`)));
			await submitForReview(admin(CO_A), asset.id);
			await expect(
				approveAsset(consejero(CO_A), asset.id, shared),
			).rejects.toBeInstanceOf(QuorumNotMetError);
		});

		test("an approval opened before the current version existed cannot approve it", async () => {
			const stale = await approvalRow(CO_A, "approved");
			await Bun.sleep(5);
			const asset = await uploadAs(admin(CO_A), "GOV", `apr stale ${uid()}`);
			await submitForReview(admin(CO_A), asset.id);
			await expect(
				approveAsset(consejero(CO_A), asset.id, stale),
			).rejects.toBeInstanceOf(QuorumNotMetError);
		});

		test("approve of a draft (not in review) is an invalid transition even with a valid approval", async () => {
			const draft = await uploadAs(admin(CO_A), "GOV", `apr draft ${uid()}`);
			await expect(
				approveAsset(consejero(CO_A), draft.id, await approvalRow(CO_A)),
			).rejects.toBeInstanceOf(InvalidTransitionError);
		});

		test("a new version clears the approval: the approved bytes are the only bytes that publish (RN-7)", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `apr new ${uid()}`);
			const reopened = await addVersion(
				admin(CO_A),
				asset.id,
				input(bytesOf("cambio")),
			);
			const state = await getAsset(admin(CO_A), asset.id);
			expect(state.status).toBe("draft");
			expect(state.approvalId).toBeNull();
			await expect(
				publishAsset(secretario(CO_A), asset.id, reopened.value.id),
			).rejects.toBeInstanceOf(InvalidTransitionError);
		});

		// ---- LEG and FIN are not publishable -------------------------------------------------------------------------------------------

		for (const category of ["LEG", "FIN"] as const) {
			test(`${category} assets are approved but never published (§3, residents have no access)`, async () => {
				const asset = await uploadAs(
					admin(CO_A),
					category,
					`${category} ${uid()}`,
				);
				await submitForReview(admin(CO_A), asset.id);
				await approveAsset(presidente(CO_A), asset.id, await approvalRow(CO_A, "approved", "M36", asset.id));
				await expect(
					publishAsset(admin(CO_A), asset.id, asset.currentVersion!.id),
				).rejects.toBeInstanceOf(CategoryNotPublishableError);
				expect((await getAsset(admin(CO_A), asset.id)).status).toBe("approved");
				await expect(getAsset(resident(CO_A), asset.id)).rejects.toBeInstanceOf(
					DocumentNotFoundError,
				);
			});
		}

		// ---- T-12 cross-tenant ------------------------------------------------------------------------------------------------------------

		test("T-12 (G-TENANT): an asset of A is 404 from B in service, in HTTP and in every write", async () => {
			const asset = await publishedAsset(CO_A, "GOV", `T12 ${uid()}`);
			const fromB = admin(CO_B);
			await expect(getAsset(fromB, asset.asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			await expect(grantDownload(fromB, asset.asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			await expect(
				listAccessLog(fromB, asset.asset.id, { limit: 10, offset: 0 }),
			).rejects.toBeInstanceOf(DocumentNotFoundError);
			await expect(
				submitForReview(fromB, asset.asset.id),
			).rejects.toBeInstanceOf(DocumentNotFoundError);
			await expect(
				addVersion(fromB, asset.asset.id, input(bytesOf("intruso"))),
			).rejects.toBeInstanceOf(DocumentNotFoundError);
			await expect(archiveAsset(fromB, asset.asset.id)).rejects.toBeInstanceOf(
				DocumentNotFoundError,
			);
			await expect(
				softDeleteAsset(fromB, asset.asset.id),
			).rejects.toBeInstanceOf(DocumentNotFoundError);

			const listed = await listAssets(admin(CO_B), { limit: 100, offset: 0 });
			expect(listed.items.map((i) => i.id)).not.toContain(asset.asset.id);

			const get = await handleGetAsset(
				req(
					"GET",
					`/v1/documents/assets/${asset.asset.id}`,
					DEV_USER_BETA,
					CO_B,
				),
				asset.asset.id,
			);
			expect(get.status).toBe(404);
			expect(((await get.json()) as { error: string }).error).toBe("not_found");

			// A user with no membership in B cannot even select B and reach A's data.
			const alphaInB = await handleGetAsset(
				req(
					"GET",
					`/v1/documents/assets/${asset.asset.id}`,
					DEV_USER_ALPHA,
					CO_B,
				),
				asset.asset.id,
			);
			expect(alphaInB.status).toBe(403);
		});

		test("T-12 (G-TENANT): the RLS role sees no A rows under B and cannot write A rows under B", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T12 rls ${uid()}`);
			const seen = await withTenantContext(admin(CO_B), (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.id, asset.id)),
			);
			expect(seen).toEqual([]);

			// The app role has no UPDATE grant on title (migration 0057: column-level grant), so the write is refused outright.
			// With a granted column the RLS USING clause would still match zero rows; both outcomes keep A's row intact.
			const updateErr = await errorText(
				withTenantContext(admin(CO_B), (tx) =>
					tx
						.update(documentAssets)
						.set({ title: "hackeado" })
						.where(eq(documentAssets.id, asset.id)),
				),
			);
			expect(updateErr).toMatch(/permission denied/);
			const titleUpdated = await withTenantContext(admin(CO_B), (tx) =>
				tx
					.update(documentAssets)
					.set({ updatedAt: sql`now()` })
					.where(eq(documentAssets.id, asset.id))
					.returning({ id: documentAssets.id }),
			);
			expect(titleUpdated).toEqual([]);

			expect(
				await errorText(
					withTenantContext(admin(CO_B), (tx) =>
						tx.insert(documentAssets).values({
							copropertyId: CO_A,
							countryCode: "CO",
							folderId: asset.folderId,
							title: "x",
							createdBy: DEV_USER_ALPHA,
						}),
					),
				),
			).not.toBe("");
			expect(
				await errorText(
					withTenantContext(admin(CO_B), (tx) =>
						tx.insert(documentFolders).values({
							copropertyId: CO_A,
							countryCode: "CO",
							category: "GOV",
							name: "Intruso",
						}),
					),
				),
			).not.toBe("");
			expect(
				await errorText(
					withTenantContext(admin(CO_B), (tx) =>
						tx.insert(documentVersions).values({
							copropertyId: CO_A,
							countryCode: "CO",
							assetId: asset.id,
							versionNo: 9,
							storageRef: `${CO_A}/${asset.id}/${uid()}`,
							sha256: "a".repeat(64),
							sizeBytes: 3,
							mimeType: "application/pdf",
							createdBy: DEV_USER_ALPHA,
						}),
					),
				),
			).not.toBe("");

			const [still] = await rowsOwner(CO_A, (tx) =>
				tx.select().from(documentAssets).where(eq(documentAssets.id, asset.id)),
			);
			expect(still?.title).not.toBe("hackeado");
		});

		// Single-use grant route: /v1/documents/files/<coproperty>/<grant>?expires&sig&asset&version&actor
		function fileRoute(grantUrl: string) {
			const url = new URL(`http://localhost${grantUrl}`);
			const [, , , , co, grantId] = url.pathname.split("/");
			return { url, co: co!, grantId: grantId! };
		}

		test("T-12 (G-TENANT): a download grant of A cannot be redeemed under B, and the B attempt does not consume it", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T12 file ${uid()}`);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, co, grantId } = fileRoute(grant.url);
			expect(co).toBe(CO_A);

			const underB = await handleFile(
				new Request(url.toString()),
				CO_B,
				grantId,
			);
			expect(underB.status).toBe(404);
			const [row] = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentDownloadGrants)
					.where(eq(documentDownloadGrants.id, grantId)),
			);
			expect(row?.consumedAt).toBeNull();

			const ok = await handleFile(new Request(url.toString()), CO_A, grantId);
			expect(ok.status).toBe(200);
			expect(
				new TextDecoder().decode(new Uint8Array(await ok.arrayBuffer())),
			).toContain("%PDF-1.4");
		});

		test("T-12 (G-TENANT): a grant of A carrying B's coproperty in the path is 404 and writes nothing under B", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T12 path ${uid()}`);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, grantId } = fileRoute(grant.url);
			const rewritten = url
				.toString()
				.replace(`/files/${CO_A}/`, `/files/${CO_B}/`);
			expect(rewritten).not.toBe(url.toString());
			expect(
				(await handleFile(new Request(rewritten), CO_B, grantId)).status,
			).toBe(404);
			const grantRows = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentDownloadGrants)
					.where(eq(documentDownloadGrants.id, grantId)),
			);
			expect(grantRows).toHaveLength(1);
			expect(grantRows[0]?.consumedAt).toBeNull();
		});

		test("T-12 (G-TENANT) table layer: a correctly signed B-bound binding cannot consume A's grant row", async () => {
			// The HMAC alone would stop a B-bound URL. This proves the row itself is out of reach: even with a valid signature
			// (as if the secret leaked), the UPDATE finds no row under B and A's grant stays unconsumed.
			const { asset } = await publishedAsset(CO_A, "GOV", `T12 table ${uid()}`);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { grantId } = fileRoute(grant.url);
			const expires = Number(
				new URL(`http://localhost${grant.url}`).searchParams.get("expires"),
			);
			const forged = {
				grantId,
				copropertyId: CO_B,
				assetId: asset.id,
				versionId: grant.versionId,
				actorUserId: DEV_USER_ALPHA,
			};
			expect(
				await redeemDownloadGrant(forged, expires, signGrant(forged, expires)),
			).toBeNull();
			const [row] = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentDownloadGrants)
					.where(eq(documentDownloadGrants.id, grantId)),
			);
			expect(row?.consumedAt).toBeNull();
			// The genuine A binding still redeems the grant once.
			expect(
				(
					await handleFile(
						new Request(new URL(`http://localhost${grant.url}`).toString()),
						CO_A,
						grantId,
					)
				).status,
			).toBe(200);
		});

		test("download grant works once: the second fetch of the same URL is 404 and the row is consumed", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `T12 once ${uid()}`);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, co, grantId } = fileRoute(grant.url);
			const first = await handleFile(new Request(url.toString()), co, grantId);
			expect(first.status).toBe(200);
			const second = await handleFile(new Request(url.toString()), co, grantId);
			expect(second.status).toBe(404);
			expect(((await second.json()) as { error: string }).error).toBe(
				"not_found",
			);
			const [row] = await rowsOwner(CO_A, (tx) =>
				tx
					.select()
					.from(documentDownloadGrants)
					.where(eq(documentDownloadGrants.id, grantId)),
			);
			expect(row?.consumedAt).not.toBeNull();
		});

		test("the file route answers attachment, application/octet-stream, nosniff, no-store and a sandbox CSP", async () => {
			const { asset } = await publishedAsset(
				CO_A,
				"GOV",
				`T12 headers ${uid()}`,
			);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, co, grantId } = fileRoute(grant.url);
			const res = await handleFile(new Request(url.toString()), co, grantId);
			expect(res.status).toBe(200);
			expect(res.headers.get("content-type")).toBe("application/octet-stream");
			expect(res.headers.get("content-disposition")).toBe("attachment");
			expect(res.headers.get("x-content-type-options")).toBe("nosniff");
			expect(res.headers.get("cache-control")).toBe("private, no-store");
			expect(res.headers.get("content-security-policy")).toBe("sandbox");
			expect(res.headers.get("content-length")).toBe(
				String((await res.clone().arrayBuffer()).byteLength),
			);
		});

		test("tampered sig, asset, version or actor each fail (404), and none of them consumes the grant", async () => {
			const { asset } = await publishedAsset(
				CO_A,
				"GOV",
				`T12 tamper ${uid()}`,
			);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, co, grantId } = fileRoute(grant.url);
			const sig = url.searchParams.get("sig")!;
			const variants: [string, string][] = [
				["sig", (sig[0] === "0" ? "1" : "0") + sig.slice(1)],
				["asset", uid()],
				["version", uid()],
				["actor", DEV_USER_BETA],
			];
			for (const [param, value] of variants) {
				const t = new URL(url.toString());
				t.searchParams.set(param, value);
				const res = await handleFile(new Request(t.toString()), co, grantId);
				expect({ param, status: res.status }).toEqual({ param, status: 404 });
			}
			const genuine = await handleFile(
				new Request(url.toString()),
				co,
				grantId,
			);
			expect(genuine.status).toBe(200);
		});

		test("wrong-version binding: a grant for version 2 does not redeem with version 1 of the same asset", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `T12 version ${uid()}`);
			const v1 = asset.currentVersion!.id;
			await addVersion(
				admin(CO_A),
				asset.id,
				input(bytesOf("v2 de la misma acta")),
			);
			const grant = await grantDownload(admin(CO_A), asset.id);
			expect(grant.versionId).not.toBe(v1);
			const { url, co, grantId } = fileRoute(grant.url);
			const swapped = new URL(url.toString());
			swapped.searchParams.set("version", v1);
			expect(
				(await handleFile(new Request(swapped.toString()), co, grantId)).status,
			).toBe(404);
			expect(
				(await handleFile(new Request(url.toString()), co, grantId)).status,
			).toBe(200);
		});

		test("an expired grant is 404 even with a valid signature: the row expiry is enforced on redeem", async () => {
			const { asset } = await publishedAsset(
				CO_A,
				"GOV",
				`T12 expired ${uid()}`,
			);
			const grant = await grantDownload(admin(CO_A), asset.id);
			const { url, co, grantId } = fileRoute(grant.url);
			await ownerTx(CO_A, (tx) =>
				tx
					.update(documentDownloadGrants)
					.set({ expiresAt: new Date(Date.now() - 1000) })
					.where(eq(documentDownloadGrants.id, grantId)),
			);
			expect(
				(await handleFile(new Request(url.toString()), co, grantId)).status,
			).toBe(404);
		});

		// ---- HTTP role matrix (§3, handler layer) -----------------------------------------------------------------------------------------

		test("HTTP upload role matrix: only the E cells can create an asset in their category", async () => {
			const cases: {
				user: string;
				category: string;
				status: number;
				who: string;
			}[] = [
				{
					user: DEV_USER_ALPHA,
					category: "GOV",
					status: 201,
					who: "admin_ph GOV",
				},
				{
					user: DEV_USER_ALPHA,
					category: "LEG",
					status: 403,
					who: "admin_ph LEG (view only)",
				},
				{
					user: DEV_USER_ALPHA,
					category: "FIN",
					status: 403,
					who: "admin_ph FIN (view only)",
				},
				{
					user: DEV_USER_IOTA,
					category: "FIN",
					status: 201,
					who: "accountant FIN (E em FIN)",
				},
				{
					user: DEV_USER_IOTA,
					category: "GOV",
					status: 403,
					who: "accountant GOV",
				},
				{
					user: DEV_USER_ETA,
					category: "GOV",
					status: 403,
					who: "director GOV (view only)",
				},
				{
					user: DEV_USER_GAMMA,
					category: "GOV",
					status: 403,
					who: "consejero/presidente GOV",
				},
				{
					user: DEV_USER_EPSILON,
					category: "GOV",
					status: 403,
					who: "revisor_fiscal GOV",
				},
				{
					user: DEV_USER_ZETA,
					category: "GOV",
					status: 403,
					who: "residente GOV",
				},
				{
					user: DEV_USER_DELTA,
					category: "GOV",
					status: 403,
					who: "porteria GOV",
				},
				{
					user: DEV_USER_THETA,
					category: "GOV",
					status: 403,
					who: "staff GOV",
				},
			];
			for (const c of cases) {
				const res = await handleCreateAsset(
					req(
						"POST",
						"/v1/documents/assets",
						c.user,
						CO_A,
						uploadForm({
							category: c.category,
							title: `matriz ${c.who} ${uid()}`,
							bytes: bytesOf(uid()),
						}),
					),
				);
				expect({ who: c.who, status: res.status }).toEqual({
					who: c.who,
					status: c.status,
				});
			}
		});

		test("HTTP upload rejects a type outside the allow-list (415) and a missing file (400)", async () => {
			const html = await handleCreateAsset(
				req(
					"POST",
					"/v1/documents/assets",
					DEV_USER_ALPHA,
					CO_A,
					uploadForm({
						category: "GOV",
						title: `html ${uid()}`,
						bytes: bytesOf("<html>"),
						mime: "text/html",
					}),
				),
			);
			expect(html.status).toBe(415);
			const noFile = new FormData();
			noFile.append("sha256", "a".repeat(64));
			noFile.append("category", "GOV");
			noFile.append("title", "sin archivo");
			const missing = await handleCreateAsset(
				req("POST", "/v1/documents/assets", DEV_USER_ALPHA, CO_A, noFile),
			);
			expect(missing.status).toBe(400);
		});

		test("HTTP versions and archive follow the §3 cells: E cells add versions, only director and admin_ph archive", async () => {
			const asset = await uploadAs(admin(CO_A), "GOV", `http ver ${uid()}`);
			const addByConsejero = await handleAddVersion(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/versions`,
					DEV_USER_GAMMA,
					CO_A,
					uploadForm({ bytes: bytesOf("gamma") }),
				),
				asset.id,
			);
			expect(addByConsejero.status).toBe(403);
			const addByAdmin = await handleAddVersion(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/versions`,
					DEV_USER_ALPHA,
					CO_A,
					uploadForm({ bytes: bytesOf("admin v2") }),
				),
				asset.id,
			);
			expect(addByAdmin.status).toBe(201);
			expect(
				((await addByAdmin.json()) as { version: { versionNo: number } })
					.version.versionNo,
			).toBe(2);

			const archiveByConsejero = await handleArchive(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/archive`,
					DEV_USER_GAMMA,
					CO_A,
				),
				asset.id,
			);
			expect(archiveByConsejero.status).toBe(403);
			const archiveByAdmin = await handleArchive(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/archive`,
					DEV_USER_ALPHA,
					CO_A,
				),
				asset.id,
			);
			expect(archiveByAdmin.status).toBe(200);
			expect(
				((await archiveByAdmin.json()) as { asset: { status: string } }).asset
					.status,
			).toBe("archived");
		});

		test("HTTP access log: only director and revisor_fiscal read it; the rest is 403", async () => {
			const { asset } = await publishedAsset(CO_A, "GOV", `log http ${uid()}`);
			await grantDownload(admin(CO_A), asset.id);
			const dir = await handleAccessLog(
				req(
					"GET",
					`/v1/documents/assets/${asset.id}/access-log`,
					DEV_USER_ETA,
					CO_A,
				),
				asset.id,
			);
			expect(dir.status).toBe(200);
			const body = (await dir.json()) as { items: { action: string }[] };
			expect(body.items.some((i) => i.action === "download")).toBe(true);
			const rev = await handleAccessLog(
				req(
					"GET",
					`/v1/documents/assets/${asset.id}/access-log`,
					DEV_USER_EPSILON,
					CO_A,
				),
				asset.id,
			);
			expect(rev.status).toBe(200);
			const admin403 = await handleAccessLog(
				req(
					"GET",
					`/v1/documents/assets/${asset.id}/access-log`,
					DEV_USER_ALPHA,
					CO_A,
				),
				asset.id,
			);
			expect(admin403.status).toBe(403);
			const resident403 = await handleAccessLog(
				req(
					"GET",
					`/v1/documents/assets/${asset.id}/access-log`,
					DEV_USER_ZETA,
					CO_A,
				),
				asset.id,
			);
			expect(resident403.status).toBe(403);
		});

		test("HTTP end to end: upload, submit, approve (council), publish, resident download and file bytes", async () => {
			const title = `E2E acta ${uid()}`;
			const bytes = bytesOf("acta de asamblea 2026");
			const created = await handleCreateAsset(
				req(
					"POST",
					"/v1/documents/assets",
					DEV_USER_ALPHA,
					CO_A,
					uploadForm({ category: "GOV", title, bytes }),
				),
			);
			expect(created.status).toBe(201);
			const asset = (
				(await created.json()) as {
					asset: { id: string; currentVersion: { id: string } };
				}
			).asset;

			const submitted = await handleSubmitReview(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/submit-review`,
					DEV_USER_ALPHA,
					CO_A,
				),
				asset.id,
			);
			expect(submitted.status).toBe(200);

			const apr = await approvalRow(CO_A, "approved", "M36", asset.id);
			const approved = await handleApprove(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/approve`,
					DEV_USER_GAMMA,
					CO_A,
					JSON.stringify({ envelope_id: apr }),
					{ "content-type": "application/json" },
				),
				asset.id,
			);
			expect(approved.status).toBe(200);

			const published = await handlePublish(
				req(
					"POST",
					`/v1/documents/assets/${asset.id}/publish`,
					DEV_USER_ALPHA,
					CO_A,
					JSON.stringify({ version_id: asset.currentVersion.id }),
					{ "content-type": "application/json" },
				),
				asset.id,
			);
			expect(published.status).toBe(201);

			const list = await handleListAssets(
				req("GET", "/v1/documents/assets?limit=100", DEV_USER_ZETA, CO_A),
			);
			expect(
				((await list.json()) as { items: { id: string }[] }).items.map(
					(i) => i.id,
				),
			).toContain(asset.id);

			const dl = await handleDownload(
				req(
					"GET",
					`/v1/documents/assets/${asset.id}/download`,
					DEV_USER_ZETA,
					CO_A,
				),
				asset.id,
			);
			expect(dl.status).toBe(200);
			expect(dl.headers.get("cache-control")).toBe("no-store");
			const { download } = (await dl.json()) as {
				download: { url: string; sha256: string };
			};
			expect(download.sha256).toBe(sha256Hex(bytes));

			const { url, co, grantId } = fileRoute(download.url);
			const file = await handleFile(new Request(url.toString()), co, grantId);
			expect(file.status).toBe(200);
			expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
		});

		// ---- policies and grants on the six tables ------------------------------------------------------------------------------------

		test("the six document_* tables have FORCE RLS, a tenant policy on coproperty_id, and RN-3/RN-11 grants", async () => {
			const tables = [
				"document_folder",
				"document_asset",
				"document_version",
				"document_publication",
				"document_access_log",
				"document_signature_request",
			];
			const list = sql.join(
				tables.map((t) => sql`${t}`),
				sql`, `,
			);
			const rls = await db.execute<{
				relname: string;
				relrowsecurity: boolean;
				relforcerowsecurity: boolean;
			}>(sql`
      select c.relname, c.relrowsecurity, c.relforcerowsecurity
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relname in (${list})`);
			expect(rls.map((r) => r.relname).sort()).toEqual([...tables].sort());
			for (const r of rls) {
				expect({
					table: r.relname,
					enabled: r.relrowsecurity,
					forced: r.relforcerowsecurity,
				}).toEqual({ table: r.relname, enabled: true, forced: true });
			}

			const policies = await db.execute<{
				tablename: string;
				policyname: string;
				qual: string;
			}>(sql`
      select tablename, policyname, qual from pg_policies where schemaname = 'public' and tablename in (${list})`);
			for (const t of tables) {
				const p = policies.find(
					(x) => x.tablename === t && x.policyname === `${t}_tenant_isolation`,
				);
				expect({
					table: t,
					hasPolicy: Boolean(p),
					usesScope: p?.qual.includes("app.coproperty_id") ?? false,
				}).toEqual({ table: t, hasPolicy: true, usesScope: true });
			}

			const [trg] = await db.execute<{ n: number }>(
				sql`select count(*)::int as n from pg_trigger where tgname = 'document_access_log_no_update' and not tgisinternal`,
			);
			expect(trg?.n).toBe(1);

			const [g] = await db.execute<{
				asset_del: boolean;
				version_del: boolean;
				log_upd: boolean;
				log_del: boolean;
			}>(sql`
      select has_table_privilege('gestiaph_app', 'document_asset', 'DELETE') as asset_del,
             has_table_privilege('gestiaph_app', 'document_version', 'DELETE') as version_del,
             has_table_privilege('gestiaph_app', 'document_access_log', 'UPDATE') as log_upd,
             has_table_privilege('gestiaph_app', 'document_access_log', 'DELETE') as log_del`);
			expect(g).toEqual({
				asset_del: false,
				version_del: false,
				log_upd: false,
				log_del: false,
			});
		});
	},
);
