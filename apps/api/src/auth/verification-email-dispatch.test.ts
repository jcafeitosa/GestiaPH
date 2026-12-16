import { describe, expect, test } from "bun:test";
import { createAuth } from "./auth.ts";
import type { EmailSender } from "./email-sender.ts";

// A provider that never answers. Before the fix, sign-up waited on it; the response must not.
const neverAnsweringSender: EmailSender = {
  sendVerificationEmail: () => new Promise<void>(() => {}),
  sendPasswordResetEmail: async () => {},
  sendInvitationEmail: async () => {},
};

describe("verification e-mail dispatch (RF-072)", () => {
  test("sendVerificationEmail returns while the provider is still pending", async () => {
    const auth = createAuth({ emailSender: neverAnsweringSender, rateLimitEnabled: false });
    const send = auth.options.emailVerification?.sendVerificationEmail;
    if (!send) throw new Error("sendVerificationEmail não configurado");
    const now = new Date();
    const params = {
      user: { id: "u1", email: "owner@example.test", name: "Owner", emailVerified: false, createdAt: now, updatedAt: now },
      url: "https://api.example.test/verify?token=t",
      token: "t",
    } as unknown as Parameters<typeof send>[0];
    const outcome = await Promise.race([
      send(params).then(() => "returned"),
      new Promise<string>((resolve) => setTimeout(() => resolve("blocked"), 200)),
    ]);
    expect(outcome).toBe("returned");
  });
});
