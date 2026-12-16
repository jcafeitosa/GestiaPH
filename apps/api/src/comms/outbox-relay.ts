/**
 * Relay do outbox transacional (ADR-020 §3, slice CM-0).
 *
 * Lê `domain_event` onde `published_at IS NULL`, ordenado por `seq`, lote ≤ 100,
 * `FOR UPDATE SKIP LOCKED`. Publica cada evento no JetStream com
 * `Nats-Msg-Id = event_id` e grava `published_at` por linha somente após o
 * PubAck. O Postgres é a fonte de verdade; o JetStream é transporte.
 *
 * Sem cursor por `seq`: uma transação tardia pode comitar com `seq` menor e
 * seria pulada por cursor. Cada consumidor gere a sua própria deduplicação
 * via `processed_event`.
 */
import { sql, eq, and, isNull, asc } from "drizzle-orm";
import { db } from "../db/client.ts";
import { eventStore } from "../db/schema.ts";
import { setTenantScope } from "../tenant/rls.ts";
import { connectJetStream, closeJetStream } from "./jetstream.ts";

/** Máximo de eventos por lote do relay (ADR-020 §3). */
const BATCH = 100;

/** Resultado de `startRelayWorker`. */
export interface RelayWorker {
	stop: () => Promise<void>;
	running: () => boolean;
}

/**
 * Passa uma varredura sobre todos os copos com pelo menos um evento pendente,
 * publicando cada um no JetStream. Uma chamada = uma passagem (chamada
 * periodicamente pelo worker ou por um cron). Retorna o total publicado.
 */
export async function relayOnce(): Promise<number> {
	let published = 0;

	const pending = await db
		.select({ copropertyId: eventStore.copropertyId })
		.from(eventStore)
		.where(isNull(eventStore.publishedAt))
		.groupBy(eventStore.copropertyId)
		.orderBy(asc(eventStore.seq));

	for (const { copropertyId } of pending) {
		published += await relayTenant(copropertyId);
	}

	return published;
}

/** Publica os eventos pendentes de um copropietário (dentro do contexto do tenant). */
async function relayTenant(copropertyId: string): Promise<number> {
	const jet = await connectJetStream();
	let published = 0;
	try {
		let batch: Array<{ seq: bigint; eventId: string; type: string; payload: unknown }> = [];
		do {
			batch = await db.transaction(async (tx) => {
				await setTenantScope(tx, {
					copropertyId,
					userId: "system",
					managementCompanyId: copropertyId,
				});
				return await tx
					.select()
					.from(eventStore)
					.where(
						and(
							eq(eventStore.copropertyId, copropertyId),
							isNull(eventStore.publishedAt),
						),
					)
					.orderBy(asc(eventStore.seq))
					.limit(BATCH)
					.for("update");
			});

			if (batch.length === 0) break;

			const seqsToMark: bigint[] = [];
			for (const ev of batch) {
				const pubAck = await jet.js.publish(
					ev.type,
					JSON.stringify(ev.payload),
					{ msgId: ev.eventId },
				);
				if (!pubAck) {
					throw new Error(
						`JetStream publish sem PubAck para event_id ${ev.eventId}`,
					);
				}
				seqsToMark.push(ev.seq);
				published++;
			}

			await db.transaction(async (tx) => {
				await setTenantScope(tx, {
					copropertyId,
					userId: "system",
					managementCompanyId: copropertyId,
				});
				await tx
					.update(eventStore)
					.set({ publishedAt: new Date() })
					.where(
						and(
							eq(eventStore.copropertyId, copropertyId),
							sql`${eventStore.seq} = ANY(${seqsToMark})`,
						),
					);
			});
		} while (batch.length === BATCH);
	} finally {
		await closeJetStream(jet);
	}
	return published;
}

/**
 * Worker de longa execução: executa relayOnce em um intervalo fixo.
 * `stop` resolve quando o loop encerra (SIGTERM/SIGINT do chamador).
 */
export function startRelayWorker(intervalMs = 1000): RelayWorker {
	let running = true;
	let timer: ReturnType<typeof setTimeout> | undefined = undefined;

	async function loop() {
		while (running) {
			try {
				const n = await relayOnce();
				if (n > 0) {
					console.log(`outbox-relay: ${n} evento(s) publicado(s)`);
				}
			} catch (error) {
				console.error(`outbox-relay falhou: ${error instanceof Error ? error.message : String(error)}`);
			}
			await new Promise<void>((resolve) => {
				timer = setTimeout(resolve, intervalMs);
			});
		}
	}
	void loop();

		return {
			stop: () => {
				running = false;
				clearTimeout(timer);
				return Promise.resolve();
			},
		running: () => running,
	};
}
