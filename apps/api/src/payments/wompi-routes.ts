import type { WompiConfig } from "../wompi/config.ts";
import { loadWompiConfigFromEnv } from "../wompi/config.ts";
import type { WompiWebhookEnvelope } from "../wompi/webhook.ts";
import {
  isWompiEventFresh,
  verifyWompiEventChecksum,
  wompiEnvironmentMatches,
  wompiEventChecksum,
} from "../wompi/webhook.ts";
import { webhookDedupeKey } from "../modules/pagos/domain/payments.ts";
import { wompiEventStore, type WompiEventStore } from "./wompi-events.ts";
import { WompiClient } from "../wompi/client.ts";
import { wompiCheckoutIntegritySignature } from "../wompi/integrity.ts";
import { requireTenantContext } from "../tenant/guard.ts";
import type { TenantContext } from "../tenant/types.ts";
import type { TenantScope } from "../tenant/rls.ts";
import { findPaymentIntent, type PaymentIntentRow } from "./intents.ts";
import type { SettlementOutcome, WompiSettlementInput } from "./settlement.ts";
import { logError } from "../observability/logger.ts";
import { requestIdOf } from "../observability/http.ts";

const INVALID_JSON_MESSAGE = "El cuerpo de la solicitud no es JSON válido.";

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function wompiNotConfigured(): Response {
  return json(
    {
      error: "wompi_not_configured",
      message: "La pasarela de pagos no está configurada. Contacta al administrador.",
    },
    503,
  );
}

/** One client per config, so the merchant acceptance cache is shared across requests. */
const merchantClients = new WeakMap<WompiConfig, WompiClient>();

function merchantClientFor(config: WompiConfig): WompiClient {
  let client = merchantClients.get(config);
  if (!client) {
    client = new WompiClient(config);
    merchantClients.set(config, client);
  }
  return client;
}

export async function handleWompiMerchantConfig(
  config: WompiConfig | null,
): Promise<Response> {
  if (!config) return wompiNotConfigured();
  try {
    const merchant = await merchantClientFor(config).getMerchantAcceptance();
    return json({
      environment: config.environment,
      publicKey: config.publicKey,
      acceptance: {
        acceptanceToken: merchant.data.presigned_acceptance.acceptance_token,
        personalAuthToken:
          merchant.data.presigned_personal_data_auth.acceptance_token,
      },
    });
  } catch (err) {
    logError("wompi_merchant_failed", {}, err);
    return json(
      { error: "wompi_merchant_error", message: "No pudimos consultar la pasarela de pagos. Intenta de nuevo más tarde." },
      502,
    );
  }
}

export type CheckoutDeps = {
  resolveTenant: (req: Request) => Promise<TenantContext | Response>;
  findIntent: (scope: TenantScope, reference: string) => Promise<PaymentIntentRow | null>;
};

export const defaultCheckoutDeps: CheckoutDeps = {
  resolveTenant: requireTenantContext,
  findIntent: findPaymentIntent,
};

/**
 * Signs a checkout for a stored payment intent. Auth and tenant come from the session (never the body), and the amount
 * and currency come from the intent row. A body amount that disagrees with the intent answers 422: the client never
 * sets what is charged. Only a pending intent is signed.
 */
export async function handleWompiCheckoutSignature(
  req: Request,
  config: WompiConfig | null,
  deps: CheckoutDeps = defaultCheckoutDeps,
): Promise<Response> {
  // Session and tenant first: an anonymous caller learns nothing about the body rules or the gateway state.
  const ctx = await deps.resolveTenant(req);
  if (ctx instanceof Response) return ctx;
  if (!config) return wompiNotConfigured();
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_json", message: INVALID_JSON_MESSAGE }, 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return json({ error: "invalid_input", message: "El cuerpo debe ser un objeto JSON." }, 400);
  }
  const record = body as Record<string, unknown>;
  const reference = typeof record.reference === "string" ? record.reference.trim() : "";
  const currency = record.currency;
  const hint = record.amountMinor ?? record.amount_in_cents;
  if (!reference || reference.length > 120) {
    return json({ error: "invalid_input", message: "La referencia es obligatoria." }, 400);
  }
  if (currency !== "COP") {
    return json({ error: "invalid_input", message: "La moneda debe ser COP." }, 400);
  }
  if (hint !== undefined && (typeof hint !== "number" || !Number.isSafeInteger(hint) || hint <= 0)) {
    return json({ error: "invalid_input", message: "El monto debe ser un entero positivo en centavos." }, 400);
  }

  const intent = await deps.findIntent(
    { userId: ctx.userId, copropertyId: ctx.copropertyId, managementCompanyId: ctx.managementCompanyId },
    reference,
  );
  if (!intent) {
    return json({ error: "intent_not_found", message: "No encontramos el pago solicitado." }, 404);
  }
  if (intent.status !== "pending") {
    return json({ error: "intent_not_payable", message: "Este pago ya no se puede iniciar." }, 409);
  }
  // Money is bigint minor units. A value above Number's safe range would be signed with a different number.
  if (intent.amountMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
    return json({ error: "amount_too_large", message: "El monto excede el máximo que se puede firmar." }, 422);
  }
  const amountMinor = Number(intent.amountMinor);
  if (hint !== undefined && hint !== amountMinor) {
    return json({ error: "amount_mismatch", message: "El monto no coincide con el pago registrado." }, 422);
  }
  return json({
    reference: intent.reference,
    amountMinor,
    currency: "COP",
    environment: config.environment,
    publicKey: config.publicKey,
    signature: wompiCheckoutIntegritySignature({
      reference: intent.reference,
      amountMinor,
      currency: "COP",
      integritySecret: config.integritySecret,
    }),
  });
}

export type WompiWebhookDeps = {
  nowSeconds?: () => number;
  /**
   * Applies the verified event to the M8 ledger (payment/settlement.ts). The
   * consumer is idempotent by Wompi transaction id, so it is called on every
   * delivery, also a redelivery, to survive a transient failure. Absent in
   * store-only tests; app.ts wires the real one.
   */
  settle?: (input: WompiSettlementInput) => Promise<SettlementOutcome>;
};

/** Fields of `data` the handler acts on. They must be covered by the Wompi signature. */
const CRITICAL_SIGNED_PROPERTIES = ["transaction.id", "transaction.status", "transaction.amount_in_cents"] as const;

export async function handleWompiWebhook(
  req: Request,
  config: WompiConfig | null,
  store: WompiEventStore = wompiEventStore,
  deps: WompiWebhookDeps = {},
): Promise<Response> {
  if (!config) return wompiNotConfigured();
  let envelope: WompiWebhookEnvelope;
  try {
    envelope = (await req.json()) as WompiWebhookEnvelope;
  } catch {
    return json({ error: "invalid_json", message: INVALID_JSON_MESSAGE }, 400);
  }
  const properties = envelope?.signature?.properties;
  if (
    !Array.isArray(properties) ||
    !properties.every((p) => typeof p === "string") ||
    typeof envelope.data !== "object" ||
    Array.isArray(envelope.data) ||
    envelope.data === null ||
    typeof envelope.timestamp !== "number" ||
    typeof envelope.event !== "string"
  ) {
    return json({ error: "invalid_event_shape", message: "El evento de Wompi no tiene la forma esperada." }, 400);
  }
  const headerChecksum = req.headers.get("X-Event-Checksum");
  if (!verifyWompiEventChecksum(envelope, config.eventsSecret, headerChecksum)) {
    return json({ error: "invalid_checksum", message: "La firma del evento no es válida." }, 403);
  }
  // Replay window (#345): freshness is checked only after the signature proves the
  // timestamp was not tampered with.
  const nowSeconds = deps.nowSeconds?.() ?? Math.floor(Date.now() / 1000);
  if (!isWompiEventFresh(envelope.timestamp, nowSeconds)) {
    return json({ error: "stale_event", message: "El evento de Wompi está fuera de la ventana de tiempo permitida." }, 403);
  }
  // Environment (#345): the wire value (`test`/`prod`) must match the configured
  // environment. Missing or unknown values fail closed.
  if (!wompiEnvironmentMatches(envelope.environment, config.environment)) {
    return json({ error: "environment_mismatch", message: "El evento de Wompi no corresponde al entorno configurado." }, 403);
  }
  // Verified digest recomputed from the signed data, not taken from the header:
  // verify accepts either checksum, so the header alone is not authenticated.
  const eventChecksum = wompiEventChecksum({
    data: envelope.data,
    signature: envelope.signature,
    timestamp: envelope.timestamp,
    eventsSecret: config.eventsSecret,
  });

  const transaction = envelope.data.transaction as Record<string, unknown> | undefined;
  const status = transaction?.status == null ? null : String(transaction.status);
  const transactionId = transaction?.id == null ? null : String(transaction.id);
  // D-5 (CFO-P1-6): idempotency key = event | transaction id | status | timestamp.
  // Keying on the checksum alone would store a divergent-amount redelivery as a
  // second APPROVED; the dedupe key collides and the settlement applies once.
  // Events without a transaction fall back to the verified checksum.
  let dedupeKey = eventChecksum.toLowerCase();
  if (transactionId !== null && status !== null) {
    try {
      dedupeKey = webhookDedupeKey({
        event: envelope.event,
        transactionId,
        status,
        timestamp: envelope.timestamp,
      });
    } catch {
      // A part the key format rejects (empty or containing the separator) keeps
      // the checksum key: still unique per signed payload.
    }
  }
  let inserted: boolean;
  try {
    inserted = await store.insertIfAbsent({
      dedupeKey,
      checksum: eventChecksum.toLowerCase(),
      event: envelope.event,
      transactionId,
      status,
      payload: envelope as unknown as Record<string, unknown>,
    });
  } catch (error) {
    const requestId = requestIdOf(req);
    logError("wompi_event_persist_failed", { event: envelope.event, request_id: requestId }, error);
    return json({ error: "persist_failed", message: "No pudimos registrar el evento. Intenta de nuevo más tarde.", request_id: requestId }, 500);
  }

  // Events are stored before any money moves. The ledger consumer is idempotent by
  // Wompi transaction id, so it also runs on a redelivery (a transient failure is
  // retried by Wompi) and never applies a transaction twice.
  let settlement: SettlementOutcome | undefined;
  if (deps.settle && transactionId !== null && status !== null) {
    const signedProperties = new Set(properties);
    const unsigned = CRITICAL_SIGNED_PROPERTIES.filter((property) => !signedProperties.has(property));
    const reference = transaction?.reference == null ? null : String(transaction.reference);
    const amount = transaction?.amount_in_cents;
    // Amount and status are signed; the reference is the routing key and the intent's
    // stored amount is checked again before any allocation, so a tampered reference
    // can only match an intent with the same signed amount.
    if (unsigned.length === 0 && reference !== null && typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0) {
      try {
        settlement = await deps.settle({
          transactionId,
          reference,
          amountMinor: BigInt(amount),
          status,
        });
      } catch (error) {
        const requestId = requestIdOf(req);
        logError("wompi_settlement_failed", { event: envelope.event, request_id: requestId }, error);
        return json({ error: "settlement_failed", message: "No pudimos aplicar el pago. Wompi puede reintentar.", request_id: requestId }, 500);
      }
    }
  }

  return json({
    received: true,
    duplicate: !inserted,
    event: envelope.event,
    status,
    dedupeKey,
    settlement: settlement?.result ?? null,
  });
}

export function getWompiConfig(): WompiConfig | null {
  return loadWompiConfigFromEnv();
}
