import type { WompiConfig } from "../wompi/config.ts";
import { loadWompiConfigFromEnv } from "../wompi/config.ts";
import type { WompiWebhookEnvelope } from "../wompi/webhook.ts";
import { verifyWompiEventChecksum, wompiEventChecksum } from "../wompi/webhook.ts";
import { wompiEventStore, type WompiEventStore } from "./wompi-events.ts";
import { WompiClient } from "../wompi/client.ts";
import { redactForLog, redactText } from "../observability/redact.ts";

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
    console.error("wompi_merchant_failed", redactForLog(err));
    return json(
      { error: "wompi_merchant_error", message: "No pudimos consultar la pasarela de pagos. Intenta de nuevo más tarde." },
      502,
    );
  }
}

export async function handleWompiCheckoutSignature(
  req: Request,
  config: WompiConfig | null,
): Promise<Response> {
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
  const amountInCents = record.amountInCents ?? record.amount_in_cents;
  if (!reference || typeof amountInCents !== "number" || !Number.isSafeInteger(amountInCents) || amountInCents <= 0) {
    return json(
      { error: "invalid_input", message: "La referencia y el monto (entero positivo en centavos) son obligatorios." },
      400,
    );
  }
  if (currency !== "COP") {
    return json({ error: "invalid_input", message: "La moneda debe ser COP." }, 400);
  }
  // Checkout signing requires a payment intent first (M9 D-7). Sign nothing until then.
  return json(
    { error: "payment_intents_required", message: "Primero debe crearse la intención de pago." },
    501,
  );
}

export async function handleWompiWebhook(
  req: Request,
  config: WompiConfig | null,
  store: WompiEventStore = wompiEventStore,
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
  // Idempotency key = digest recomputed from the authenticated data, not the header:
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
  let inserted: boolean;
  try {
    inserted = await store.insertIfAbsent({
      checksum: eventChecksum.toLowerCase(),
      event: envelope.event,
      transactionId,
      status,
      payload: envelope as unknown as Record<string, unknown>,
    });
  } catch (error) {
    // 500 makes Wompi redeliver; the checksum key keeps the retry idempotent.
    console.error("wompi_event_persist_failed", { event: envelope.event, error: redactText(String(error)) });
    return json({ error: "persist_failed", message: "No pudimos registrar el evento. Intenta de nuevo más tarde." }, 500);
  }

  // Events are stored only: mapping to PaymentIntent and the ledger (M8/M9) is not implemented (E3 NO-GO).
  return json({
    received: true,
    duplicate: !inserted,
    event: envelope.event,
    status,
  });
}

export function getWompiConfig(): WompiConfig | null {
  return loadWompiConfigFromEnv();
}
