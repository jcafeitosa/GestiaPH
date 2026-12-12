// M16 S3 adapter against a real S3-compatible endpoint (SeaweedFS in compose). Skipped unless DOCUMENT_S3_ENDPOINT is set.
// Local run: DOCUMENT_S3_ENDPOINT=http://127.0.0.1:8333 DOCUMENT_S3_BUCKET=gestiaph-documents DOCUMENT_S3_ACCESS_KEY=devkey \
//            DOCUMENT_S3_SECRET_KEY=devsecret bun test src/modules/documents/s3-storage.test.ts
import { describe, expect, test } from "bun:test";
import { S3DocumentStorage, storageKey } from "./storage.ts";

const ENDPOINT = process.env.DOCUMENT_S3_ENDPOINT?.trim() ?? "";

const CO = crypto.randomUUID();
const ASSET = crypto.randomUUID();
const BYTES = new TextEncoder().encode("%PDF-1.4 acta de asamblea s3");

function adapter(): S3DocumentStorage {
	return new S3DocumentStorage({
		endpoint: ENDPOINT,
		bucket: process.env.DOCUMENT_S3_BUCKET?.trim() || "gestiaph-documents",
		accessKeyId: process.env.DOCUMENT_S3_ACCESS_KEY?.trim() || "",
		secretAccessKey: process.env.DOCUMENT_S3_SECRET_KEY?.trim() || "",
		region: process.env.DOCUMENT_S3_REGION?.trim() || "us-east-1",
	});
}

describe.skipIf(!ENDPOINT)(
	"S3DocumentStorage against an S3-compatible endpoint",
	() => {
		test("put, get and remove round-trip the same bytes", async () => {
			const s3 = adapter();
			const ref = storageKey(CO, ASSET, crypto.randomUUID());
			await s3.put(ref, BYTES);
			const back = await s3.get(ref);
			expect(back).not.toBeNull();
			expect(Buffer.from(back!).equals(Buffer.from(BYTES))).toBe(true);
			await s3.remove(ref);
			expect(await s3.get(ref)).toBeNull();
		});

		test("put overwrites an existing key", async () => {
			const s3 = adapter();
			const ref = storageKey(CO, ASSET, crypto.randomUUID());
			await s3.put(ref, new TextEncoder().encode("first"));
			await s3.put(ref, new TextEncoder().encode("second"));
			expect(new TextDecoder().decode((await s3.get(ref))!)).toBe("second");
			await s3.remove(ref);
		});

		test("get of a missing key returns null, not an error", async () => {
			expect(
				await adapter().get(storageKey(CO, ASSET, crypto.randomUUID())),
			).toBeNull();
		});

		test("remove of a missing key does not throw (best-effort undo)", async () => {
			await expect(
				adapter().remove(storageKey(CO, ASSET, crypto.randomUUID())),
			).resolves.toBeUndefined();
		});

		test("an invalid key is rejected before any request leaves the process", async () => {
			const s3 = adapter();
			const hostile = [
				"../etc/passwd",
				`${CO}/${ASSET}`,
				`${CO}/${ASSET}/${crypto.randomUUID()}/extra`,
				`${CO.toUpperCase()}/${ASSET}/${crypto.randomUUID()}`,
				"",
			];
			for (const ref of hostile) {
				await expect(s3.put(ref, BYTES)).rejects.toThrow("invalid storage key");
				await expect(s3.get(ref)).rejects.toThrow("invalid storage key");
				await expect(s3.remove(ref)).rejects.toThrow("invalid storage key");
			}
		});
	},
);
