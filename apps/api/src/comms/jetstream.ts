/** Stub do cliente JetStream (ADR-020 §3). Implementação real pendente. */
export function connectJetStream() {
	return {
		js: {
			publish: async (_topic: string, _payload: string, _opts?: { msgId?: string }) => undefined,
		},
	};
}
export function closeJetStream(_jet: ReturnType<typeof connectJetStream>) {
	return Promise.resolve();
}
