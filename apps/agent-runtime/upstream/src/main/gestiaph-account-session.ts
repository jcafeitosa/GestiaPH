import { session } from "electron";
import type { GestiaphSessionTransport } from "./gestiaph-session.ts";

export const GESTIAPH_ACCOUNT_PARTITION = "persist:gestiaph-account";

export function createPartitionTransport(): GestiaphSessionTransport {
	const accountSession = session.fromPartition(GESTIAPH_ACCOUNT_PARTITION);
	return {
		fetch: (input, init) => accountSession.fetch(input instanceof URL ? input.href : input, init),
		clearSession: async () => {
			await accountSession.clearStorageData();
			await accountSession.clearCache();
		},
	};
}
