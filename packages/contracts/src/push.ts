import { z } from "zod";

/** Web Push subscriptions (apps/api/src/push). The provider seam (FCM, APNs) reuses the same subscription shape. */

export const vapidPublicKeySchema = z.object({
  publicKey: z.string().min(1),
});

/** POST /v1/push/subscriptions body: the browser PushSubscription, https endpoint and base64url keys. */
export const pushSubscriptionBodySchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }),
  p256dh: z.string().min(40).regex(/^[A-Za-z0-9_-]+$/),
  auth: z.string().min(10).regex(/^[A-Za-z0-9_-]+$/),
});

export const pushSubscribedSchema = z.object({
  subscribed: z.literal(true),
});

/** DELETE /v1/push/subscriptions body: only the endpoint identifies the caller's own subscription. */
export const pushUnsubscribeBodySchema = z.object({
  endpoint: z.url({ protocol: /^https$/ }),
});
