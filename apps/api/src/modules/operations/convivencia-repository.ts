// Port for M25 case persistence. Every method takes the coproperty id, so an implementation must scope by it
// (RLS in Postgres). The in-memory adapter below backs the unit tests until the schema migration exists.
import type { CaseEvent, CaseState } from "./convivencia-service-types.ts";

export interface ConvivenciaCaseRepository {
	insert(coPropertyId: string, state: CaseState): Promise<void>;
	get(coPropertyId: string, caseId: string): Promise<CaseState | null>;
	/** Optimistic: stores `state` only if the stored version equals `expectedVersion`. */
	replace(
		coPropertyId: string,
		state: CaseState,
		expectedVersion: number,
	): Promise<boolean>;
	/** Append-only. There is deliberately no update or delete. */
	appendEvent(
		coPropertyId: string,
		event: Omit<CaseEvent, "seq">,
	): Promise<CaseEvent>;
	listEvents(
		coPropertyId: string,
		caseId: string,
	): Promise<readonly CaseEvent[]>;
}

const clone = <T>(v: T): T => structuredClone(v);

export function createInMemoryCaseRepository(): ConvivenciaCaseRepository {
	const cases = new Map<string, Map<string, CaseState>>();
	const events = new Map<string, Map<string, CaseEvent[]>>();

	const casesOf = (coPropertyId: string): Map<string, CaseState> => {
		const m = cases.get(coPropertyId) ?? new Map<string, CaseState>();
		cases.set(coPropertyId, m);
		return m;
	};
	const eventsOf = (coPropertyId: string): Map<string, CaseEvent[]> => {
		const m = events.get(coPropertyId) ?? new Map<string, CaseEvent[]>();
		events.set(coPropertyId, m);
		return m;
	};

	return {
		async insert(coPropertyId, state) {
			const m = casesOf(coPropertyId);
			if (m.has(state.id)) throw new Error("case id already exists");
			m.set(state.id, clone(state));
		},
		async get(coPropertyId, caseId) {
			const s = casesOf(coPropertyId).get(caseId);
			return s ? clone(s) : null;
		},
		async replace(coPropertyId, state, expectedVersion) {
			const m = casesOf(coPropertyId);
			const current = m.get(state.id);
			if (!current || current.version !== expectedVersion) return false;
			m.set(state.id, clone(state));
			return true;
		},
		async appendEvent(coPropertyId, event) {
			const m = eventsOf(coPropertyId);
			const list = m.get(event.caseId) ?? [];
			const stored = Object.freeze({
				...event,
				seq: list.length + 1,
			}) as CaseEvent;
			m.set(event.caseId, [...list, stored]);
			return stored;
		},
		async listEvents(coPropertyId, caseId) {
			return eventsOf(coPropertyId).get(caseId) ?? [];
		},
	};
}
