import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { createApp } from "../../app.ts";

const validLead = {
  name: "Ana Pérez",
  email: "ana@administradora.example",
  company: "Administradora Ejemplo",
  units: 12,
  message: "Queremos ver el módulo de PQRS.",
};

const post = (body: unknown) =>
  createApp().handle(
    new Request("http://api.test/v1/public/contact", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

const prev = { inbox: process.env.CONTACT_INBOX, resend: process.env.RESEND_API_KEY, node: process.env.NODE_ENV };

beforeEach(() => {
  process.env.CONTACT_INBOX = "ventas@gestiaph.test";
  delete process.env.RESEND_API_KEY;
  process.env.NODE_ENV = "development";
});

afterEach(() => {
  if (prev.inbox === undefined) delete process.env.CONTACT_INBOX;
  else process.env.CONTACT_INBOX = prev.inbox;
  if (prev.resend !== undefined) process.env.RESEND_API_KEY = prev.resend;
  if (prev.node !== undefined) process.env.NODE_ENV = prev.node;
});

describe("POST /v1/public/contact", () => {
  test("rejects malformed JSON", async () => {
    const res = await post("{not json");
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_json");
  });

  test.each([
    ["name", { ...validLead, name: "   " }],
    ["email", { ...validLead, email: "sin-arroba" }],
    ["company", { ...validLead, company: undefined }],
    ["units", { ...validLead, units: 0 }],
    ["units", { ...validLead, units: 1.5 }],
    ["units", { ...validLead, units: "12" }],
    ["message", { ...validLead, message: "x".repeat(1001) }],
  ])("rejects invalid %s without sending mail", async (field, body) => {
    const info = spyOn(console, "info").mockImplementation(() => {});
    try {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(((await res.json()) as { error: string }).error).toBe(`invalid_${field}`);
      expect(info).not.toHaveBeenCalled();
    } finally {
      info.mockRestore();
    }
  });

  test("accepts a valid lead and routes it to CONTACT_INBOX", async () => {
    const info = spyOn(console, "info").mockImplementation(() => {});
    try {
      const res = await post(validLead);
      expect(res.status).toBe(202);
      expect(await res.json()).toEqual({ status: "received" });
      const logged = info.mock.calls.map((c) => String(c[0])).join("\n");
      expect(logged).toContain("to=ventas@gestiaph.test");
      expect(logged).toContain("Administradora Ejemplo");
    } finally {
      info.mockRestore();
    }
  });

  test("accepts a lead without message", async () => {
    const info = spyOn(console, "info").mockImplementation(() => {});
    try {
      const res = await post({ ...validLead, message: undefined });
      expect(res.status).toBe(202);
    } finally {
      info.mockRestore();
    }
  });
});
