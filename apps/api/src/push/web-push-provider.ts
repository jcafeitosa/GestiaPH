// Web Push (VAPID) provider behind PushProvider (M65 push slice). Self-hosted: no third-party push service of ours,
// only the browser vendors' push endpoints that the subscription itself names. FCM and APNs plug in beside it later.
import { sendNotification } from "web-push";
import { env } from "../env.ts";
import type { PushDeliveryResult, PushMessage, PushProvider, PushSubscriptionInput } from "./push-rules.ts";
import { ensurePushContentMinimal } from "./push-content.ts";

export type VapidConfig = { publicKey: string; privateKey: string; subject: string };
export type VapidEnvSource = Partial<Record<"VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT", string | undefined>>;

/** A push request that hangs must not hold a request transaction, so every send is bounded. */
export const PUSH_SEND_TIMEOUT_MS = 5000;

/** Null when push is not configured. With any of the three set, all three are mandatory and the subject must be mailto: or https:. */
export function loadVapidConfig(source: VapidEnvSource = env.VAPID): VapidConfig | null {
  const publicKey = source.VAPID_PUBLIC_KEY?.trim();
  const privateKey = source.VAPID_PRIVATE_KEY?.trim();
  const subject = source.VAPID_SUBJECT?.trim();
  if (!publicKey && !privateKey && !subject) return null;
  if (!publicKey || !privateKey || !subject) {
    throw new Error("VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT must be set together");
  }
  if (!/^(mailto:|https:\/\/)/.test(subject)) throw new Error("VAPID_SUBJECT must start with mailto: or https://");
  return { publicKey, privateKey, subject };
}

type Sender = typeof sendNotification;

export class WebPushProvider implements PushProvider {
  readonly name = "web-push" as const;
  /** The sender is injectable so the delivery rules are tested without a network. */
  constructor(
    private readonly config: VapidConfig,
    private readonly sender: Sender = sendNotification,
  ) {}

  async send(subscription: PushSubscriptionInput, message: PushMessage): Promise<PushDeliveryResult> {
    // RF-178 / #450: conteúdo mínimo — nunca transporta dado sensível no payload.
    ensurePushContentMinimal(message);
    try {
      await this.sender(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(message),
        {
          vapidDetails: { subject: this.config.subject, publicKey: this.config.publicKey, privateKey: this.config.privateKey },
          TTL: 60,
          timeout: PUSH_SEND_TIMEOUT_MS,
          // US-5: high-priority pushes (urgente layer) ask the push service for priority delivery.
          urgency: message.priority === "high" ? "high" : "normal",
        },
      );
      return { delivered: true, gone: false };
    } catch (error) {
      // 404 and 410 mean the browser dropped the subscription: the caller deletes it.
      const status = (error as { statusCode?: number }).statusCode;
      return { delivered: false, gone: status === 404 || status === 410 };
    }
  }
}
