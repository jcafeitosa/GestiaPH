import { describe, expect, test } from "bun:test";
import { createApp } from "../../app.ts";
import { createFixedWindowLimiter } from "./rate-limit.ts";

describe("createFixedWindowLimiter", () => {
  test("blocks after the limit and allows again once the window elapses", () => {
    const limiter = createFixedWindowLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.hit("a", 0)).toBeNull();
    expect(limiter.hit("a", 100)).toBeNull();
    expect(limiter.hit("a", 200)).toBe(800);
    expect(limiter.hit("a", 999)).toBe(1);
    expect(limiter.hit("a", 1000)).toBeNull();
  });

  test("counts keys independently", () => {
    const limiter = createFixedWindowLimiter({ limit: 1, windowMs: 1000 });
    expect(limiter.hit("a", 0)).toBeNull();
    expect(limiter.hit("b", 0)).toBeNull();
    expect(limiter.hit("a", 0)).not.toBeNull();
  });
});

describe("POST /v1/public/contact rate limit", () => {
  test("returns 429 with Retry-After after 5 requests from one client", async () => {
    const app = createApp();
    const send = (ip: string) =>
      app.handle(
        new Request("http://api.test/v1/public/contact", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": ip },
          body: "{not json",
        }),
      );

    for (let i = 0; i < 5; i++) expect((await send("203.0.113.7")).status).toBe(400);

    const limited = await send("203.0.113.7");
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("Retry-After"))).toBeGreaterThan(0);
    const body: unknown = await limited.json();
    expect(body).toMatchObject({ error: "rate_limited" });

    expect((await send("198.51.100.9")).status).toBe(400);
  });
});
