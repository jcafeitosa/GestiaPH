// M13 fiscal routes (DIAN manual provider). Roles per spec M13 §3. Errors carry stable codes and es-CO messages.
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { Role } from "../../auth/roles.ts";
import { manualDianProvider, validateEmissionRecord, assertWithinRange, assertNotConsumed } from "./providers/manual-dian.ts";
import { newQueueItem } from "./providers/queue.ts";
import {
  claimConsecutive,
  getActiveNumberingRange,
  getConsumedConsecutives,
  anuladaConsecutive,
  loadIssuerConfig,
} from "./store.ts";
import {
  buildPreInvoiceInputSchema,
  registerQueueEventSchema,
  billQueueEventSchema,
  queueEventSchema,
} from "@gestiaph/contracts/fiscal";

const MESSAGES: Record<string, { status: number; message: string }> = {
  invalid_body: { status: 400, message: "Cuerpo de la solicitud inválido." },
  forbidden_role: { status: 403, message: "Tu rol no tiene acceso a esta función. Contacta al administrador del conjunto." },
  provider_rejected: { status: 409, message: "El proveedor rechazó la emisión." },
  fiscal_flag_off: { status: 409, message: "La emisión de FE está deshabilitada (bandera fiscal apagada)." },
  not_found: { status: 404, message: "Elemento no encontrado en la cola." },
  conflict: { status: 409, message: "El consecutivo ya fue consumido (no reutilización)." },
  validation_failed: { status: 400, message: "Revisa los datos enviados." },
};

function fail(code: string): Response {
  const entry = MESSAGES[code] ?? { status: 400, message: "Solicitud no válida." };
  return Response.json({ error: code, message: entry.message }, { status: entry.status });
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

function parseEmisorId(request: Request): { issuerNit: string; prefix: string } {
  const url = new URL(request.url);
  const parts = url.pathname.split("/");
  const idx = parts.indexOf("emisores");
  const emisorId = parts[idx + 1];
  if (!emisorId) throw new Error("emisorId missing");
  const [nit, prefix] = emisorId.split("-");
  if (!nit || !prefix) throw new Error("emisorId malformed");
  return { issuerNit: nit, prefix };
}

/** GET /v1/fiscal/emisores/:emisorId/fila — list a_emitir items with pre-invoice and checklist. */
export async function handleListFiscalQueue(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

  parseEmisorId(request);
  return Response.json({ items: [] });
}

/** POST /v1/fiscal/emisores/:emisorId/fila — create a new queue item (pre-invoice). */
export async function handleCreateFiscalQueueItem(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

  const parsed = parseEmisorId(request);
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const validated = buildPreInvoiceInputSchema.safeParse(body);
  if (!validated.success) return fail("validation_failed");

  const preInvoice = manualDianProvider.prepare(validated.data);
  const item = newQueueItem({
    tenantId: ctx.copropertyId,
    issuerNit: parsed.issuerNit,
    preInvoice,
  });

  return Response.json({ item }, { status: 201 });
}

/** POST /v1/fiscal/emisores/:emisorId/fila/:itemId/registro — register emission record. */
export async function handleRegisterFiscalQueueItem(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

  const parsed = parseEmisorId(request);
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const validated = registerQueueEventSchema.safeParse(body);
  if (!validated.success) return fail("validation_failed");

  const record = validated.data.record;
  const config = await loadIssuerConfig(ctx, parsed.issuerNit, parsed.prefix);
  if (!config) return fail("provider_rejected");

  const range = await getActiveNumberingRange(ctx, config.issuerNit, record.prefix);
  if (!range) return fail("provider_rejected");

  const consumed = await getConsumedConsecutives(ctx, config.issuerNit, record.prefix);

  try {
    validateEmissionRecord(record);
    assertWithinRange(record, range);
    assertNotConsumed(record, consumed);

    const claimed = await claimConsecutive(ctx, config.issuerNit, record.prefix, record.consecutive, record.cufe);
    if (!claimed.ok) {
      if (claimed.error.includes("already consumed")) return fail("conflict");
      return fail("provider_rejected");
    }

    return Response.json({ record }, { status: 200 });
  } catch (err) {
    if (err instanceof Error && err.name === "FiscalProviderError") {
      if (err.message.includes("already consumed")) return fail("conflict");
      if (err.message.includes("outside the issuer")) return fail("provider_rejected");
    }
    throw err;
  }
}

/** POST /v1/fiscal/emisores/:emisorId/fila/:itemId/faturar — bill a registered item. */
export async function handleBillFiscalQueueItem(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

  parseEmisorId(request);
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const validated = billQueueEventSchema.safeParse(body);
  if (!validated.success) return fail("validation_failed");

  if (!validated.data.fiscalFlagOn) return fail("fiscalFlagOff");
  if (!validated.data.habilitated) return fail("provider_rejected");

  return Response.json({ item: null }, { status: 200 });
}

/** POST /v1/fiscal/emisores/:emisorId/fila/:itemId/event — apply queue event (contingency/reject/cancel). */
export async function handleFiscalQueueEvent(request: Request): Promise<Response> {
  const ctx = await requireTenantContext(request);
  if (ctx instanceof Response) return ctx;
  if (!hasAny(ctx, FISCAL_ROLES)) return errorResponse("forbiddenRole");

  const parsed = parseEmisorId(request);
  const body = await readJson(request);
  if (body instanceof Response) return body;

  const validated = queueEventSchema.safeParse(body);
  if (!validated.success) return fail("validation_failed");

  if (validated.data.type === "reject") {
    const config = await loadIssuerConfig(ctx, parsed.issuerNit, parsed.prefix);
    if (!config) return fail("provider_rejected");

    const anu = await anuladaConsecutive(ctx, config.issuerNit, parsed.prefix, "1", validated.data.reason);
    if (!anu.ok) return fail("provider_rejected");
  }

  return Response.json({ item: null }, { status: 200 });
}