// M13 fiscal routes (DIAN manual provider). Roles per spec M13 §3. Errors carry stable codes and es-CO messages.
// The queue is persisted (fiscal_queue_item): every route loads the item, applies the state machine through
// applyQueueEvent and saves the result in the same request transaction. A DIAN rejection marks the rejected
// consecutive anulada (never reused, #534) and returns the item to a_emitir for the corrected invoice.
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { Role } from "../../auth/roles.ts";
import {
	FiscalProviderError,
	type PreInvoiceInput,
} from "./providers/provider.ts";
import {
	manualDianProvider,
	validateEmissionRecord,
	assertWithinRange,
	assertNotConsumed,
	canMarkBilled,
} from "./providers/manual-dian.ts";
import {
	applyQueueEvent,
	newQueueItem,
	type QueueItem,
} from "./providers/queue.ts";
import {
	anuladaConsecutive,
	claimConsecutive,
	getConsumedConsecutives,
	loadIssuerConfig,
} from "./store.ts";
import {
	createQueueItem,
	getQueueItem,
	listQueueItems,
	saveQueueItem,
} from "./queue-store.ts";
import { queueItemToWire } from "./wire.ts";
import {
	buildPreInvoiceInputSchema,
	fiscalQueueQuerySchema,
	registerQueueEventSchema,
	billQueueEventSchema,
	queueEventSchema,
	type BuildPreInvoiceInput,
} from "@gestiaph/contracts/fiscal";

const MESSAGES: Record<string, { status: number; message: string }> = {
	invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
	provider_rejected: {
		status: 409,
		message: "El proveedor rechazó la emisión.",
	},
	fiscal_flag_off: {
		status: 409,
		message: "La emisión de FE está deshabilitada (bandera fiscal apagada).",
	},
	not_found: { status: 404, message: "Elemento no encontrado en la cola." },
	conflict: {
		status: 409,
		message: "El consecutivo ya fue consumido (no reutilización).",
	},
	invalid_transition: {
		status: 409,
		message: "El evento no es válido para el estado actual de la cola.",
	},
	validation_failed: { status: 400, message: "Revisa los datos enviados." },
};

function fail(code: string): Response {
	const entry = MESSAGES[code] ?? {
		status: 400,
		message: "Solicitud no válida.",
	};
	return Response.json(
		{ error: code, message: entry.message },
		{ status: entry.status },
	);
}

async function readJson(request: Request): Promise<unknown | Response> {
	try {
		return await request.json();
	} catch {
		return fail("invalid_body");
	}
}

function hasAny(ctx: { roles: string[] }, allowed: readonly string[]): boolean {
	return ctx.roles.some((r) => allowed.includes(r));
}

const FISCAL_ROLES = [Role.ACCOUNTANT, Role.ADMIN_PH, Role.DIRECTOR] as const;

/** "NIT-prefix" issuer id from the path. The prefix is the segment after the last dash, so a NIT with its check digit works. */
function parseEmisorId(request: Request): {
	issuerNit: string;
	prefix: string;
} {
	const url = new URL(request.url);
	const parts = url.pathname.split("/");
	const idx = parts.indexOf("emisores");
	const emisorId = parts[idx + 1];
	if (!emisorId) throw new Error("emisorId missing");
	const dash = emisorId.lastIndexOf("-");
	if (dash <= 0 || dash === emisorId.length - 1)
		throw new Error("emisorId malformed");
	return {
		issuerNit: emisorId.slice(0, dash),
		prefix: emisorId.slice(dash + 1),
	};
}

/** Contract input (money in minor units over JSON) -> fiscal domain input (bigint). */
function toPreInvoiceInput(input: BuildPreInvoiceInput): PreInvoiceInput {
	return {
		...input,
		lines: input.lines.map((line) => ({
			...line,
			unitPriceMinor: BigInt(line.unitPriceMinor),
		})),
	};
}

/** GET /v1/fiscal/emisores/:emisorId/fila — list the issuer's queue items, optionally by state. */
export async function handleListFiscalQueue(
	request: Request,
): Promise<Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

	const parsed = parseEmisorId(request);
	const url = new URL(request.url);
	const query = fiscalQueueQuerySchema.safeParse({
		state: url.searchParams.get("state") ?? undefined,
	});
	if (!query.success) return fail("validation_failed");

	const items = await listQueueItems(
		ctx,
		parsed.issuerNit,
		parsed.prefix,
		query.data.state,
	);
	return Response.json({ items: items.map(queueItemToWire) });
}

/** POST /v1/fiscal/emisores/:emisorId/fila — create and persist a new queue item (pre-invoice). */
export async function handleCreateFiscalQueueItem(
	request: Request,
): Promise<Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

	const parsed = parseEmisorId(request);
	const body = await readJson(request);
	if (body instanceof Response) return body;

	const validated = buildPreInvoiceInputSchema.safeParse(body);
	if (!validated.success) return fail("validation_failed");
	// The path names the issuer that owns the item; a body for another issuer is refused.
	if (validated.data.issuerNit !== parsed.issuerNit)
		return fail("validation_failed");

	try {
		const preInvoice = manualDianProvider.prepare(
			toPreInvoiceInput(validated.data),
		);
		const item = newQueueItem({
			tenantId: ctx.copropertyId,
			issuerNit: parsed.issuerNit,
			preInvoice,
		});
		const saved = await createQueueItem(
			ctx,
			parsed.issuerNit,
			parsed.prefix,
			item,
		);
		return Response.json({ item: queueItemToWire(saved) }, { status: 201 });
	} catch (err) {
		if (err instanceof FiscalProviderError) return fail("validation_failed");
		throw err;
	}
}

/** POST /v1/fiscal/emisores/:emisorId/fila/:itemId/registro — register the emission record from the portal. */
export async function handleRegisterFiscalQueueItem(
	request: Request,
	itemId: string,
): Promise<Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

	const parsed = parseEmisorId(request);
	const body = await readJson(request);
	if (body instanceof Response) return body;

	const validated = registerQueueEventSchema.safeParse(body);
	if (!validated.success) return fail("validation_failed");
	const record = validated.data.record;

	const item = await getQueueItem(
		ctx,
		parsed.issuerNit,
		parsed.prefix,
		itemId,
		{ forUpdate: true },
	);
	if (!item) return fail("not_found");

	let next: QueueItem;
	try {
		next = applyQueueEvent(
			item,
			{ type: "register", record },
			ctx.copropertyId,
		);
	} catch (err) {
		if (err instanceof FiscalProviderError) return fail("invalid_transition");
		throw err;
	}

	const config = await loadIssuerConfig(ctx, parsed.issuerNit, parsed.prefix);
	if (!config) return fail("provider_rejected");
	const consumed = await getConsumedConsecutives(
		ctx,
		config.issuerNit,
		record.prefix,
	);

	try {
		validateEmissionRecord(record);
		assertWithinRange(record, config.numberingRange);
		assertNotConsumed(record, consumed);
	} catch (err) {
		if (err instanceof FiscalProviderError) {
			if (err.message.includes("already consumed")) return fail("conflict");
			return fail("provider_rejected");
		}
		throw err;
	}

	const claimed = await claimConsecutive(
		ctx,
		config.issuerNit,
		record.prefix,
		record.consecutive,
		record.cufe,
	);
	if (!claimed.ok) {
		if (claimed.error.includes("already consumed")) return fail("conflict");
		return fail("provider_rejected");
	}

	const saved = await saveQueueItem(ctx, next);
	return Response.json({ item: queueItemToWire(saved) });
}

/** POST /v1/fiscal/emisores/:emisorId/fila/:itemId/faturar — bill a registered item (flag on + habilitado). */
export async function handleBillFiscalQueueItem(
	request: Request,
	itemId: string,
): Promise<Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

	const parsed = parseEmisorId(request);
	const body = await readJson(request);
	if (body instanceof Response) return body;

	const validated = billQueueEventSchema.safeParse(body);
	if (!validated.success) return fail("validation_failed");
	const { fiscalFlagOn, habilitated } = validated.data;

	const item = await getQueueItem(
		ctx,
		parsed.issuerNit,
		parsed.prefix,
		itemId,
		{ forUpdate: true },
	);
	if (!item) return fail("not_found");

	// The two production locks (RN-6): fiscal flag and issuer habilitation, plus a registered record.
	if (!canMarkBilled({ fiscalFlagOn, habilitated, record: item.record })) {
		if (!fiscalFlagOn) return fail("fiscal_flag_off");
		return fail("provider_rejected");
	}

	let next: QueueItem;
	try {
		next = applyQueueEvent(
			item,
			{ type: "bill", fiscalFlagOn, habilitated },
			ctx.copropertyId,
		);
	} catch (err) {
		if (err instanceof FiscalProviderError) return fail("invalid_transition");
		throw err;
	}

	const saved = await saveQueueItem(ctx, next);
	return Response.json({ item: queueItemToWire(saved) });
}

/**
 * POST /v1/fiscal/emisores/:emisorId/fila/:itemId/event — contingency, reject or cancel.
 * Reject keeps the rejected consecutive consumed: it is marked anulada with the DIAN reason, so the
 * corrected invoice takes the next number and the old one can never be registered again (#534).
 */
export async function handleFiscalQueueEvent(
	request: Request,
	itemId: string,
): Promise<Response> {
	const ctx = await requireTenantContext(request);
	if (ctx instanceof Response) return ctx;
	if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

	const parsed = parseEmisorId(request);
	const body = await readJson(request);
	if (body instanceof Response) return body;

	const validated = queueEventSchema.safeParse(body);
	if (!validated.success) return fail("validation_failed");
	const event = validated.data;
	// Register and bill own numbering checks in their dedicated routes; this route never bypasses them.
	if (event.type === "register" || event.type === "bill")
		return fail("validation_failed");

	const item = await getQueueItem(
		ctx,
		parsed.issuerNit,
		parsed.prefix,
		itemId,
		{ forUpdate: true },
	);
	if (!item) return fail("not_found");

	let next: QueueItem;
	try {
		next = applyQueueEvent(item, event, ctx.copropertyId);
	} catch (err) {
		if (err instanceof FiscalProviderError) return fail("invalid_transition");
		throw err;
	}

	if (event.type === "reject" && item.record !== null) {
		const anulada = await anuladaConsecutive(
			ctx,
			parsed.issuerNit,
			item.record.prefix,
			item.record.consecutive,
			event.reason,
		);
		if (!anulada.ok) return fail("provider_rejected");
	}

	const saved = await saveQueueItem(ctx, next);
	return Response.json({ item: queueItemToWire(saved) });
}
