// MQTT tenant isolation (G-TENANT, ADR-004, M12 RN-1 / RN-2).
//
// Part A is static and always runs:
//   - infra/mqtt/mosquitto.conf must refuse anonymous clients and point at the password and ACL files.
//   - The ACL is NOT in the repo: infra/mqtt/provision-agent.sh generates infra/mqtt/secrets/acl at runtime
//     (gitignored). The generator is therefore the artifact under test. It runs against a temp copy with a
//     fake `docker` on PATH, so no image is pulled and nothing under the repo is written.
//
// Part B is live and runs only when MQTT_TEST_HOST is set (same gate as mqtt-cross-tenant.test.ts). The broker
// listens on TLS only (infra/mqtt/mosquitto.conf: listener 8883, no plaintext listener by design), so Part B connects
// over TLS to MQTT_TEST_TLS_PORT (default 8883), verifying the broker certificate against MQTT_TEST_CA. It
// hand-encodes an MQTT 3.1.1 CONNECT (no client dependency) and checks the CONNACK: an anonymous CONNECT must get
// return code 5 (not authorized), and a bad username/password must not get 0 (accepted).
//
// Not covered here: cross-tenant ACL enforcement against a live broker. That needs credentials provisioned for two
// coproperties, which this suite does not have.

import { describe, expect, it, test } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { connect as tlsConnect } from "node:tls";

const repoRoot = resolve(import.meta.dir, "../../../..");
const mosquittoConfPath = join(repoRoot, "infra/mqtt/mosquitto.conf");
const provisionScriptPath = join(repoRoot, "infra/mqtt/provision-agent.sh");
const gitignorePath = join(repoRoot, ".gitignore");

const UUID_RE = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const COPROPERTY_A = "11111111-1111-4111-8111-111111111111";
const COPROPERTY_B = "22222222-2222-4222-8222-222222222222";

// ---------------------------------------------------------------------------
// Part A: static checks
// ---------------------------------------------------------------------------

/** Collects every directive of a mosquitto.conf file, keyed by name; values keep order. */
function parseMosquittoConf(text: string): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const [key, ...rest] = line.split(/\s+/);
    if (key === undefined) continue;
    directives.set(key, [...(directives.get(key) ?? []), rest.join(" ")]);
  }
  return directives;
}

describe("mosquitto.conf (static)", () => {
  const conf = parseMosquittoConf(readFileSync(mosquittoConfPath, "utf8"));

  it("disables anonymous clients", () => {
    expect(conf.get("allow_anonymous")).toEqual(["false"]);
  });

  it("loads credentials and ACL from the paths mounted by compose.yaml", () => {
    expect(conf.get("password_file")).toEqual(["/mosquitto/config/passwd"]);
    expect(conf.get("acl_file")).toEqual(["/mosquitto/config/acl"]);
  });

  it("does not grant anonymous access through any listener-level override", () => {
    const anonymousOverrides = [...conf.entries()].filter(
      ([key, values]) => key.includes("anonymous") && values.some((v) => v !== "false"),
    );
    expect(anonymousOverrides).toEqual([]);
  });
});

describe("ACL generator (infra/mqtt/provision-agent.sh)", () => {
  /**
   * Runs the real generator inside a fresh temp directory. A fake `docker` on PATH makes the
   * passwd step a no-op, so only the ACL-writing logic is exercised.
   */
  function sandbox(): { dir: string; binDir: string } {
    const dir = mkdtempSync(join(tmpdir(), "mqtt-acl-test-"));
    const binDir = join(dir, "bin");
    mkdirSync(binDir);
    writeFileSync(join(binDir, "docker"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
    copyFileSync(provisionScriptPath, join(dir, "provision-agent.sh"));
    return { dir, binDir };
  }

  function provision(
    box: { dir: string; binDir: string },
    args: string[],
  ): { exitCode: number | null; stderr: string } {
    const result = Bun.spawnSync(["bash", join(box.dir, "provision-agent.sh"), ...args], {
      env: { ...process.env, PATH: `${box.binDir}:${process.env.PATH ?? ""}` },
      stdout: "pipe",
      stderr: "pipe",
    });
    // stdout carries the generated password (printed once by design); it is deliberately not captured here.
    return { exitCode: result.exitCode, stderr: result.stderr.toString() };
  }

  function readAcl(box: { dir: string }): string {
    return readFileSync(join(box.dir, "secrets", "acl"), "utf8");
  }

  it("is gitignored, so the generated ACL never reaches the repo", () => {
    const lines = readFileSync(gitignorePath, "utf8").split("\n").map((l) => l.trim());
    expect(lines).toContain("infra/mqtt/secrets/");
  });

  it("generates an ACL where every topic grant is scoped to the provisioned coproperty prefix", () => {
    const box = sandbox();
    expect(provision(box, ["agent-a", COPROPERTY_A]).exitCode).toBe(0);
    expect(provision(box, ["agent-b", COPROPERTY_B]).exitCode).toBe(0);

    const acl = readAcl(box);
    let currentUser: string | undefined;
    const grants: Array<{ user: string; topic: string }> = [];

    for (const raw of acl.split("\n")) {
      const line = raw.trim();
      if (line === "" || line.startsWith("#")) continue;
      const userMatch = /^user ([A-Za-z0-9._-]{1,64})$/.exec(line);
      if (userMatch) {
        currentUser = userMatch[1];
        continue;
      }
      // Anything that is not a user block or a scoped topic line (pattern, bare `topic #`, ...) fails here.
      const topicMatch = new RegExp(`^topic readwrite gestiaph/(${UUID_RE})/#$`).exec(line);
      expect(topicMatch, `unexpected ACL line: ${line}`).not.toBeNull();
      expect(currentUser, "topic line outside a user block").toBeDefined();
      grants.push({ user: currentUser ?? "", topic: topicMatch?.[1] ?? "" });
    }

    expect(grants).toEqual([
      { user: "agent-a", topic: COPROPERTY_A },
      { user: "agent-b", topic: COPROPERTY_B },
    ]);
  });

  it("refuses coproperty values that would widen the grant (wildcards, short or non-UUID values)", () => {
    for (const bad of ["#", "+", "*", "gestiaph/#", `${COPROPERTY_A}/#`, "11111111-1111-4111-8111", ""]) {
      const box = sandbox();
      const result = provision(box, ["agent-x", bad]);
      expect(result.exitCode, `coproperty ${JSON.stringify(bad)} was accepted`).toBe(2);
      expect(existsSync(join(box.dir, "secrets", "acl"))).toBe(false);
    }
  });

  it("refuses agent names that contain MQTT wildcards or path separators", () => {
    for (const bad of ["#", "+", "a/b", "a b", ""]) {
      const box = sandbox();
      expect(provision(box, [bad, COPROPERTY_A]).exitCode, `agent ${JSON.stringify(bad)} was accepted`).toBe(2);
    }
  });

  it("refuses to re-provision an existing agent", () => {
    const box = sandbox();
    expect(provision(box, ["agent-a", COPROPERTY_A]).exitCode).toBe(0);
    const second = provision(box, ["agent-a", COPROPERTY_B]);
    expect(second.exitCode).toBe(1);
    expect(readAcl(box)).not.toContain(COPROPERTY_B);
  });
});

// ---------------------------------------------------------------------------
// Part B: live TLS broker (skipped unless MQTT_TEST_HOST is set)
// ---------------------------------------------------------------------------

const liveHost = process.env.MQTT_TEST_HOST;
const liveTlsPort = Number(process.env.MQTT_TEST_TLS_PORT ?? 8883);
const liveCaPath = process.env.MQTT_TEST_CA;
const live = Boolean(liveHost);

/** MQTT CONNACK return code for "not authorized" (MQTT 3.1.1, section 3.2.2.3). */
const CONNACK_NOT_AUTHORIZED = 5;

/** MQTT string: 2-byte big-endian length followed by UTF-8 bytes. */
function encodeMqttString(value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  const length = Buffer.alloc(2);
  length.writeUInt16BE(bytes.length);
  return Buffer.concat([length, bytes]);
}

/** MQTT variable-length integer used for the fixed-header remaining length. */
function encodeRemainingLength(value: number): Buffer {
  const out: number[] = [];
  let remaining = value;
  do {
    let digit = remaining % 128;
    remaining = Math.floor(remaining / 128);
    if (remaining > 0) digit |= 0x80;
    out.push(digit);
  } while (remaining > 0);
  return Buffer.from(out);
}

/** Hand-built MQTT 3.1.1 CONNECT packet (protocol level 4, clean session, keepalive 30s). */
function buildConnect(options: { clientId: string; username?: string; password?: string }): Buffer {
  let flags = 0x02; // clean session
  const payload: Buffer[] = [encodeMqttString(options.clientId)];
  if (options.username !== undefined) {
    flags |= 0x80;
    payload.push(encodeMqttString(options.username));
  }
  if (options.password !== undefined) {
    flags |= 0x40;
    payload.push(encodeMqttString(options.password));
  }
  const variableHeader = Buffer.concat([encodeMqttString("MQTT"), Buffer.from([0x04, flags, 0x00, 0x1e])]);
  const body = Buffer.concat([variableHeader, ...payload]);
  return Buffer.concat([Buffer.from([0x10]), encodeRemainingLength(body.length), body]);
}

type ProbeResult = { kind: "connack"; returnCode: number } | { kind: "closed" };

/**
 * Sends one CONNECT over TLS and reports what the broker did: a CONNACK with its return code, or a close without one.
 * The broker certificate is verified against the CA in MQTT_TEST_CA (same approach as mqtt-cross-tenant.test.ts).
 * Rejects on TLS or socket errors and on silence, so an unreachable or non-MQTT endpoint fails the test instead of passing.
 */
function probeConnect(host: string, port: number, ca: Buffer, packet: Buffer): Promise<ProbeResult> {
  return new Promise((resolvePromise, reject) => {
    const socket = tlsConnect(
      { host, port, ca, servername: "localhost", rejectUnauthorized: true },
      () => socket.write(packet),
    );
    let received = Buffer.alloc(0);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error(`no CONNACK and no close from ${host}:${port} within 5s`));
    }, 5000);

    socket.on("data", (chunk: Buffer) => {
      received = Buffer.concat([received, chunk]);
      if (received.length < 4) return;
      clearTimeout(timer);
      socket.end();
      const packetType = received[0];
      const returnCode = received[3];
      if (packetType !== 0x20 || returnCode === undefined) {
        reject(new Error(`unexpected reply to CONNECT: ${received.toString("hex")}`));
        return;
      }
      resolvePromise({ kind: "connack", returnCode });
    });
    socket.on("close", () => {
      clearTimeout(timer);
      resolvePromise({ kind: "closed" });
    });
    socket.on("error", (error: Error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** Refused means: CONNACK with a non-zero return code, or the broker closed the socket. */
function expectRefused(result: ProbeResult): void {
  if (result.kind === "connack") {
    expect(result.returnCode, "broker accepted the CONNECT (CONNACK rc 0)").not.toBe(0);
  }
}

/** Reads the broker CA; a missing MQTT_TEST_CA fails loudly rather than downgrading to an unverified connection. */
function readCa(): Buffer {
  if (!liveCaPath) throw new Error("MQTT_TEST_CA must point at the broker ca.crt when MQTT_TEST_HOST is set");
  return readFileSync(liveCaPath);
}

describe.skipIf(!live)("live broker refuses unauthenticated clients", () => {
  test("anonymous CONNECT (no username, no password) is refused with CONNACK rc 5", async () => {
    const result = await probeConnect(
      liveHost ?? "",
      liveTlsPort,
      readCa(),
      buildConnect({ clientId: `isolation-probe-${randomUUID()}` }),
    );
    expect(result).toEqual({ kind: "connack", returnCode: CONNACK_NOT_AUTHORIZED });
  }, 15_000);

  test("CONNECT with an unknown username and wrong password is refused", async () => {
    const result = await probeConnect(
      liveHost ?? "",
      liveTlsPort,
      readCa(),
      buildConnect({
        clientId: `isolation-probe-${randomUUID()}`,
        username: "isolation-probe-nobody",
        password: "wrong-password",
      }),
    );
    expectRefused(result);
  }, 15_000);
});
