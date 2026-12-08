import type { WompiConfig } from "../wompi/config.ts";
import { loadWompiConfigFromEnv } from "../wompi/config.ts";
import { wompiCheckoutIntegritySignature } from "../wompi/integrity.ts";
import type { WompiWebhookEnvelope } from "../wompi/webhook.ts";
import { verifyWompiEventChecksum } from "../wompi/webhook.ts";
import { WompiClient } from "../wompi/client.ts";

function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

function wompiNotConfigured(): Response {
  return json(
    {
      error: "wompi_not_configured",
      message: "Set WOMPI_* environment variables",
    },
    503,
  );
}

export async function handleWompiMerchantConfig(
  config: WompiConfig | null,
): Promise<Response> {
  if (!config) return wompiNotConfigured();
  const client = new WompiClient(config);
  try {
    const merchant = await client.getMerchantAcceptance();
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
    const message = err instanceof Error ? err.message : "wompi_merchant_error";
    return json({ error: "wompi_merchant_error", message }, 502);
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
    return json({ error: "invalid_json" }, 400);
  }
  const record = body as Record<string, unknown>;
  const reference = String(record.reference ?? "").trim();
  const currency = String(record.currency ?? "COP").trim();
  const amountInCents = Number(record.amountInCents ?? record.amount_in_cents);
  if (!reference || !Number.isInteger(amountInCents) || amountInCents <= 0) {
    return json(
      { error: "invalid_input", message: "reference and amountInCents required" },
      400,
    );
  }
  const integrity = wompiCheckoutIntegritySignature({
    reference,
    amountInCents,
    currency,
    integritySecret: config.integritySecret,
  });
  return json({
    reference,
    amountInCents,
    currency,
    publicKey: config.publicKey,
    signatureIntegrity: integrity,
  });
}

export async function handleWompiWebhook(
  req: Request,
  config: WompiConfig | null,
): Promise<Response> {
  if (!config) return wompiNotConfigured();
  let envelope: WompiWebhookEnvelope;
  try {
    envelope = (await req.json()) as WompiWebhookEnvelope;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (
    !envelope?.signature?.properties ||
    !Array.isArray(envelope.signature.properties) ||
    typeof envelope.timestamp !== "number"
  ) {
    return json({ error: "invalid_event_shape" }, 400);
  }
  const headerChecksum = req.headers.get("X-Event-Checksum");
  const valid = verifyWompiEventChecksum(
    envelope,
    config.eventsSecret,
    headerChecksum,
  );
  if (!valid) {
    return json({ error: "invalid_checksum" }, 403);
  }

  // TODO(cartera): map envelope.data.transaction → PaymentIntent + ledger
  return json({
    received: true,
    event: envelope.event,
    status: envelope.data?.transaction
      ? (envelope.data.transaction as Record<string, unknown>).status
      : undefined,
  });
}

export function getWompiConfig(): WompiConfig | null {
  return loadWompiConfigFromEnv();
}