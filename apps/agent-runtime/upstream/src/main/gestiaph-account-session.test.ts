import { beforeEach, describe, expect, test, vi } from "vitest";

const electronSession = vi.hoisted(() => {
	const partition = {
		fetch: vi.fn(async () => new Response("{}", { status: 200 })),
		clearStorageData: vi.fn(async () => {}),
		clearCache: vi.fn(async () => {}),
	};
	return { partition, fromPartition: vi.fn(() => partition) };
});

vi.mock("electron", () => ({ session: { fromPartition: electronSession.fromPartition } }));

import { createPartitionTransport, GESTIAPH_ACCOUNT_PARTITION } from "./gestiaph-account-session";

describe("createPartitionTransport", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("uses only the isolated GestiaPH partition, never the default session", () => {
		createPartitionTransport();

		expect(electronSession.fromPartition).toHaveBeenCalledWith(GESTIAPH_ACCOUNT_PARTITION);
		expect(GESTIAPH_ACCOUNT_PARTITION).toBe("persist:gestiaph-account");
	});

	test("sends requests through the partition fetch so its cookie jar is used", async () => {
		const transport = createPartitionTransport();
		const init = { method: "GET", credentials: "include" } as RequestInit;

		await transport.fetch("https://api.gestiaph.test/v1/me", init);

		expect(electronSession.partition.fetch).toHaveBeenCalledWith("https://api.gestiaph.test/v1/me", init);
	});

	test("clearSession wipes the partition cookies and cache", async () => {
		const transport = createPartitionTransport();

		await transport.clearSession();

		expect(electronSession.partition.clearStorageData).toHaveBeenCalledTimes(1);
		expect(electronSession.partition.clearCache).toHaveBeenCalledTimes(1);
	});
});
