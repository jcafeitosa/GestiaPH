import { describe, expect, test } from "bun:test";
import { loadVapidConfig, WebPushProvider } from "./web-push-provider.ts";
import { PushContentNotMinimalError } from "./push-content.ts";

const sub = { endpoint: "https://push.example.test/abc", p256dh: "B".repeat(87), auth: "a".repeat(22) };
const config = { publicKey: "pub", privateKey: "priv", subject: "mailto:ops@example.test" };

describe("loadVapidConfig", () => {
  test("null when nothing is set", () => {
    expect(loadVapidConfig({})).toBeNull();
  });

  test("all three or none", () => {
    expect(() => loadVapidConfig({ VAPID_PUBLIC_KEY: "x" })).toThrow();
    expect(() => loadVapidConfig({ VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y" })).toThrow();
  });

  test("the subject must be mailto: or https://", () => {
    expect(() => loadVapidConfig({ VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y", VAPID_SUBJECT: "ops@example.test" })).toThrow();
    expect(loadVapidConfig({ VAPID_PUBLIC_KEY: "x", VAPID_PRIVATE_KEY: "y", VAPID_SUBJECT: "mailto:ops@example.test" })).toEqual({
      publicKey: "x",
      privateKey: "y",
      subject: "mailto:ops@example.test",
    });
  });
});

describe("WebPushProvider", () => {
  const sender = (impl: () => Promise<unknown>) => {
    const calls: unknown[][] = [];
    const fn = ((...args: unknown[]) => {
      calls.push(args);
      return impl();
    }) as unknown as ConstructorParameters<typeof WebPushProvider>[1];
    return { fn, calls };
  };

  test("delivered on success, with a bounded timeout and the VAPID details", async () => {
    const { fn, calls } = sender(async () => ({}));
    const r = await new WebPushProvider(config, fn).send(sub, { title: "t", body: "b" });
    expect(r).toEqual({ delivered: true, gone: false });
    const options = calls[0]?.[2] as { timeout: number; vapidDetails: { subject: string } };
    expect(options.timeout).toBeLessThanOrEqual(10000);
    expect(options.vapidDetails.subject).toBe(config.subject);
  });

  test("high priority maps to web-push urgency=high; absent priority maps to normal (US-5)", async () => {
    const { fn, calls } = sender(async () => ({}));
    const provider = new WebPushProvider(config, fn);
    await provider.send(sub, { title: "t", body: "b", priority: "high" });
    await provider.send(sub, { title: "t", body: "b" });
    const urgencyOf = (i: number) => {
      const call = calls[i];
      if (!call) throw new Error(`missing web-push call ${i}`);
      return (call[2] as { urgency?: string }).urgency;
    };
    expect(urgencyOf(0)).toBe("high");
    expect(urgencyOf(1)).toBe("normal");
  });

  test("404 and 410 mean the subscription is gone", async () => {
    for (const statusCode of [404, 410]) {
      const { fn } = sender(async () => {
        throw Object.assign(new Error("gone"), { statusCode });
      });
      expect(await new WebPushProvider(config, fn).send(sub, { title: "t", body: "b" })).toEqual({ delivered: false, gone: true });
    }
  });

  test("other errors are not delivered but the subscription is kept", async () => {
    const { fn } = sender(async () => {
      throw Object.assign(new Error("boom"), { statusCode: 500 });
    });
    expect(await new WebPushProvider(config, fn).send(sub, { title: "t", body: "b" })).toEqual({ delivered: false, gone: false });
  });

  test("conteúdo não mínimo não é transportado: o sender não é chamado (RF-178 / #450)", async () => {
    const { fn, calls } = sender(async () => ({}));
    const provider = new WebPushProvider(config, fn);
    await expect(
      provider.send(sub, { title: "Pago del apto 101", body: "$ 150.000 pendente" }),
    ).rejects.toThrow(PushContentNotMinimalError);
    expect(calls).toHaveLength(0);
  });
});
