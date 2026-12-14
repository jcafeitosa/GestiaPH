import { session } from "electron";

export const GESTIAPH_ACCOUNT_PARTITION = "persist:gestiaph-account";

export type GestiaphSessionTransport = {
	fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
	clearSession: () => Promise<void>;
};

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
