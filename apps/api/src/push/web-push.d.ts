// web-push 4.x is ESM and ships no types. Only the surface this provider uses is declared.
declare module "web-push" {
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload?: string,
    options?: {
      vapidDetails?: { subject: string; publicKey: string; privateKey: string };
      TTL?: number;
      timeout?: number;
      urgency?: "very-low" | "low" | "normal" | "high";
    },
  ): Promise<unknown>;
}
