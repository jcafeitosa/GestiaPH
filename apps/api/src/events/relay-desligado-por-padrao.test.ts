import { describe, expect, test } from "bun:test";
import { startOutboxRelayFromEnv } from "./composition.ts";

const origEnabled = process.env.OUTBOX_RELAY_ENABLED;
const origUrl = process.env.RELAY_DATABASE_URL;

afterEach(() => {
  if (origEnabled === undefined) delete process.env.OUTBOX_RELAY_ENABLED;
  else process.env.OUTBOX_RELAY_ENABLED = origEnabled;
  if (origUrl === undefined) delete process.env.RELAY_DATABASE_URL;
  else process.env.RELAY_DATABASE_URL = origUrl;
});

describe("relay desligado por padrão (D-1, #566)", () => {
  test("OUTBOX_RELAY_ENABLED ausente → startOutboxRelayFromEnv() retorna null", () => {
    delete process.env.OUTBOX_RELAY_ENABLED;
    expect(startOutboxRelayFromEnv()).toBeNull();
  });

  test("OUTBOX_RELAY_ENABLED=false → startOutboxRelayFromEnv() retorna null", () => {
    process.env.OUTBOX_RELAY_ENABLED = "false";
    expect(startOutboxRelayFromEnv()).toBeNull();
  });

  test("OUTBOX_RELAY_ENABLED=true com RELAY_DATABASE_URL inicia o loop e pode ser parado", () => {
    process.env.OUTBOX_RELAY_ENABLED = "true";
    process.env.RELAY_DATABASE_URL =
      "postgresql://gestiaph_relay@localhost:5432/gestiaph_test?sslmode=disable";
    const loop = startOutboxRelayFromEnv();
    expect(loop).not.toBeNull();
    expect(typeof loop.stop).toBe("function");
    loop.stop();
  });
});
