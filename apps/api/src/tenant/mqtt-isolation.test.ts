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
// Part A also checks the role grants of the generator (device / agent, see provision-agent.sh): a device cannot publish
// on access/command/, an agent cannot publish on access/event/ or access/health/, and no grant reaches outside
// gestiaph/<its coproperty>/.
//
// Not covered here: cross-tenant ACL enforcement against a live broker. That is mqtt-cross-tenant.test.ts (Part B there).

import { describe, expect, it, test } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { connect as tlsConnect } from "node:tls";

const repoRoot = resolve(import.meta.dir, "../../../..");
const mosquittoConfPath = join(repoRoot, "infra/mqtt/mosquitto.conf");
const provisionScriptPath = join(repoRoot, "infra/mqtt/provision-agent.sh");
const genTlsScriptPath = join(repoRoot, "infra/mqtt/gen-tls.sh");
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

  it("sets a TLS 1.2 floor (RF-176)", () => {
    // On the pinned mosquitto (digest in compose.yaml / CI) tls_version is the minimum version: a TLS 1.3
    // handshake against tlsv1.2 succeeds (verified live 2026-12-14), so 1.2 is the floor, not a ceiling.
    expect(conf.get("tls_version")).toEqual(["tlsv1.2"]);
  });

  it("bounds connections, inflight and queued messages, and packet size (RF-176)", () => {
    expect(conf.get("max_connections")).toEqual(["500"]);
    expect(conf.get("max_inflight_messages")).toEqual(["50"]);
    expect(conf.get("max_queued_messages")).toEqual(["1000"]);
    expect(conf.get("max_packet_size")).toEqual(["262144"]);
    expect(conf.get("allow_zero_length_clientid")).toEqual(["false"]);
  });

  it("loads the broker key from the data dir, copied in at startup with mode 600 (RF-176)", () => {
    // The broker drops privileges to the mosquitto user before loading keyfile, so the bind-mounted host key
    // (mode 600, owner/operator) would be unreadable on Linux. compose.yaml and the CI job copy it into
    // /mosquitto/data (owned by mosquitto, mode 600) before exec'ing mosquitto; keyfile points there.
    expect(conf.get("keyfile")).toEqual(["/mosquitto/data/server.key"]);
    expect(readFileSync(join(repoRoot, "compose.yaml"), "utf8")).toContain(
      "cp /mosquitto/config/tls/server.key /mosquitto/data/server.key",
    );
  });
});

describe("gen-tls.sh (static)", () => {
  it("writes the broker key with mode 600 and the certificates world-readable", () => {
    const dir = mkdtempSync(join(tmpdir(), "mqtt-tls-test-"));
    copyFileSync(genTlsScriptPath, join(dir, "gen-tls.sh"));
    const result = Bun.spawnSync(["bash", join(dir, "gen-tls.sh")], { stdout: "pipe", stderr: "pipe" });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const mode = (name: string) => statSync(join(dir, "secrets", "tls", name)).mode & 0o777;
    expect(mode("server.key")).toBe(0o600);
    expect(mode("server.crt")).toBe(0o644);
    expect(mode("ca.crt")).toBe(0o644);
    // The dev CA key never survives the script: only the broker key stays on disk.
    expect(existsSync(join(dir, "secrets", "tls", "ca.key"))).toBe(false);
  });
});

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

describe("ACL generator (infra/mqtt/provision-agent.sh)", () => {
  it("is gitignored, so the generated ACL never reaches the repo", () => {
    const lines = readFileSync(gitignorePath, "utf8").split("\n").map((l) => l.trim());
    expect(lines).toContain("infra/mqtt/secrets/");
  });

  it("generates an ACL where every topic grant is scoped to the provisioned coproperty, to the user's own device id or to its doors (#257, M12 CTO)", () => {
    const box = sandbox();
    expect(provision(box, ["device-a", COPROPERTY_A, "device", "door-1"]).exitCode).toBe(0);
    expect(provision(box, ["agent-b", COPROPERTY_B, "agent"]).exitCode).toBe(0);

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
      // Anything that is not a user block or a scoped access/ topic line (pattern, bare `topic #`, ...) fails here.
      const topicMatch = new RegExp(`^topic (read|write) gestiaph/(${UUID_RE})/access/(command|event|health)/(\\S+)$`).exec(line);
      expect(topicMatch, `unexpected ACL line: ${line}`).not.toBeNull();
      expect(currentUser, "topic line outside a user block").toBeDefined();
      const mode = topicMatch?.[1] ?? "";
      const co = topicMatch?.[2] ?? "";
      const kind = topicMatch?.[3] ?? "";
      const path = topicMatch?.[4] ?? "";
      // event/ and health/ are the device's own id (exact); the agent's read wildcard is the only other form.
      // command/ is one provisioned door per device (or the agent's write wildcard), never another device's id.
      const owner = currentUser ?? "";
      if (kind !== "command" && path !== "#") expect(path, `grant outside ${owner}'s own id: ${line}`).toBe(owner);
      grants.push({ user: owner, topic: `${co}:${mode}:${kind}:${path}` });
    }

    expect(grants).toEqual([
      { user: "device-a", topic: `${COPROPERTY_A}:read:command:door-1` },
      { user: "device-a", topic: `${COPROPERTY_A}:write:event:device-a` },
      { user: "device-a", topic: `${COPROPERTY_A}:write:health:device-a` },
      { user: "agent-b", topic: `${COPROPERTY_B}:write:command:#` },
      { user: "agent-b", topic: `${COPROPERTY_B}:read:event:#` },
      { user: "agent-b", topic: `${COPROPERTY_B}:read:health:#` },
    ]);
  });

  it("refuses coproperty values that would widen the grant (wildcards, short or non-UUID values)", () => {
    for (const bad of ["#", "+", "*", "gestiaph/#", `${COPROPERTY_A}/#`, "11111111-1111-4111-8111", ""]) {
      const box = sandbox();
      const result = provision(box, ["agent-x", bad, "agent"]);
      expect(result.exitCode, `coproperty ${JSON.stringify(bad)} was accepted`).toBe(2);
      expect(existsSync(join(box.dir, "secrets", "acl"))).toBe(false);
    }
  });

  it("refuses agent names that contain MQTT wildcards or path separators", () => {
    for (const bad of ["#", "+", "a/b", "a b", ""]) {
      const box = sandbox();
      expect(provision(box, [bad, COPROPERTY_A, "agent"]).exitCode, `agent ${JSON.stringify(bad)} was accepted`).toBe(2);
    }
  });

  it("never puts the generated password in the docker argv and leaves no temp password file (RF-176)", () => {
    const dir = mkdtempSync(join(tmpdir(), "mqtt-acl-test-"));
    const binDir = join(dir, "bin");
    const argvLog = join(dir, "docker-argv.log");
    mkdirSync(binDir);
    // Fake docker records its argv, then exits without running the -c payload (like sandbox()).
    writeFileSync(
      join(binDir, "docker"),
      `#!/bin/sh\nprintf '%s\\n' "$@" >> "${argvLog}"\nexit 0\n`,
      { mode: 0o755 },
    );
    copyFileSync(provisionScriptPath, join(dir, "provision-agent.sh"));
    const result = Bun.spawnSync(["bash", join(dir, "provision-agent.sh"), "agent-argv", COPROPERTY_A, "agent"], {
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ""}` },
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(result.exitCode, result.stderr.toString()).toBe(0);
    const password = /senha \(exibida uma vez\): (\S+)/.exec(result.stdout.toString())?.[1];
    expect(password, "script printed the generated password once").toBeDefined();
    const argv = readFileSync(argvLog, "utf8");
    expect(argv, "docker argv must not carry the password (visible in ps)").not.toContain(password ?? "");
    // The password travelled through a temp file inside secrets/; it is removed when the script exits.
    const leftovers = readdirSync(join(dir, "secrets")).filter((name) => name.startsWith("."));
    expect(leftovers).toEqual([]);
  });

  it("refuses to re-provision an existing agent", () => {
    const box = sandbox();
    expect(provision(box, ["agent-a", COPROPERTY_A, "agent"]).exitCode).toBe(0);
    const second = provision(box, ["agent-a", COPROPERTY_B, "agent"]);
    expect(second.exitCode).toBe(1);
    expect(readAcl(box)).not.toContain(COPROPERTY_B);
  });
});

// ---------------------------------------------------------------------------
// Part A (continued): role grants of the generator, checked on its output only
// ---------------------------------------------------------------------------

type Mode = "read" | "write" | "readwrite";
type Grant = { mode: Mode; topic: string };
type AclUser = { user: string; grants: Grant[] };

/**
 * Parses an ACL file as mosquitto reads it. Only `user <name>` blocks and `topic <mode> gestiaph/<uuid>/<filter>`
 * lines are allowed. Anything else (pattern, bare topic, root wildcard, other prefix) fails the test.
 */
function parseAcl(acl: string): AclUser[] {
  const users: AclUser[] = [];
  let current: AclUser | undefined;
  for (const raw of acl.split("\n")) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const userMatch = /^user ([A-Za-z0-9._-]{1,64})$/.exec(line);
    if (userMatch) {
      current = { user: userMatch[1] ?? "", grants: [] };
      users.push(current);
      continue;
    }
    const topicMatch = /^topic (read|write|readwrite) (\S+)$/.exec(line);
    expect(topicMatch, `unexpected ACL line: ${line}`).not.toBeNull();
    expect(current, "topic line outside a user block").toBeDefined();
    const topic = topicMatch?.[2] ?? "";
    expect(/^gestiaph\/[0-9a-f-]{36}\/\S+$/.test(topic), `grant outside a tenant prefix: ${topic}`).toBe(true);
    expect(topic.includes("+"), `single-level wildcard in grant: ${topic}`).toBe(false);
    current?.grants.push({ mode: (topicMatch?.[1] ?? "read") as Mode, topic });
  }
  return users;
}

/** MQTT matching for the filters this generator writes: `prefix/#` covers everything below prefix. */
function covers(filter: string, topic: string): boolean {
  if (filter.endsWith("/#")) return topic.startsWith(filter.slice(0, -1));
  return filter === topic;
}

function canPublish(user: AclUser | undefined, topic: string): boolean {
  return (user?.grants ?? []).some((g) => g.mode !== "read" && covers(g.topic, topic));
}

function canSubscribe(user: AclUser | undefined, topic: string): boolean {
  return (user?.grants ?? []).some((g) => g.mode !== "write" && covers(g.topic, topic));
}

describe("ACL roles (static, generator output)", () => {
  const P = `gestiaph/${COPROPERTY_A}`;

  /** One sandbox holds a device, an agent and a tenant B device, so cross-tenant checks use the same ACL file. */
  function roleAcl(): string {
    const box = sandbox();
    expect(provision(box, ["device-a", COPROPERTY_A, "device", "door-1"]).exitCode).toBe(0);
    expect(provision(box, ["agent-a", COPROPERTY_A, "agent"]).exitCode).toBe(0);
    expect(provision(box, ["device-b", COPROPERTY_B, "device", "door-1"]).exitCode).toBe(0);
    return readAcl(box);
  }

  test("device grants are exactly: read access/command/<door>, write access/event/<id>, write access/health/<id>", () => {
    const users = parseAcl(roleAcl());
    const device = users.find((u) => u.user === "device-a");
    expect(device?.grants).toEqual([
      { mode: "read", topic: `${P}/access/command/door-1` },
      { mode: "write", topic: `${P}/access/event/device-a` },
      { mode: "write", topic: `${P}/access/health/device-a` },
    ]);
  });

  test("agent grants are exactly: write access/command/#, read access/event/#, read access/health/#", () => {
    const users = parseAcl(roleAcl());
    const agent = users.find((u) => u.user === "agent-a");
    expect(agent?.grants).toEqual([
      { mode: "write", topic: `${P}/access/command/#` },
      { mode: "read", topic: `${P}/access/event/#` },
      { mode: "read", topic: `${P}/access/health/#` },
    ]);
  });

  test("a device cannot publish on access/command/, and its own event and health grants work", () => {
    const users = parseAcl(roleAcl());
    const device = users.find((u) => u.user === "device-a");
    expect(canPublish(device, `${P}/access/command/door-1`)).toBe(false);
    expect(canPublish(device, `${P}/access/command/#`)).toBe(false);
    expect(canPublish(device, `${P}/access/event/device-a`)).toBe(true);
    expect(canPublish(device, `${P}/access/health/device-a`)).toBe(true);
    expect(canSubscribe(device, `${P}/access/command/door-1`)).toBe(true);
  });

  test("a device is confined to its own id and to its provisioned doors (#257)", () => {
    const users = parseAcl(roleAcl());
    const device = users.find((u) => u.user === "device-a");
    expect(canPublish(device, `${P}/access/event/device-z`)).toBe(false);
    expect(canPublish(device, `${P}/access/event/device-a/door-1`)).toBe(false);
    expect(canPublish(device, `${P}/access/health/device-z`)).toBe(false);
    expect(canSubscribe(device, `${P}/access/command/door-2`)).toBe(false);
    expect(canSubscribe(device, `${P}/access/command/#`)).toBe(false);
  });

  test("a device cannot read access/event/ or access/health/", () => {
    const users = parseAcl(roleAcl());
    const device = users.find((u) => u.user === "device-a");
    expect(canSubscribe(device, `${P}/access/event/device-a`)).toBe(false);
    expect(canSubscribe(device, `${P}/access/health/device-a`)).toBe(false);
  });

  test("an agent cannot publish on access/event/ or access/health/", () => {
    const users = parseAcl(roleAcl());
    const agent = users.find((u) => u.user === "agent-a");
    expect(canPublish(agent, `${P}/access/event/device-a`)).toBe(false);
    expect(canPublish(agent, `${P}/access/health/device-a`)).toBe(false);
    expect(canPublish(agent, `${P}/access/command/door-1`)).toBe(true);
    expect(canSubscribe(agent, `${P}/access/event/device-a`)).toBe(true);
    expect(canSubscribe(agent, `${P}/access/health/device-a`)).toBe(true);
  });

  test("no role is granted a wildcard, a readwrite on the whole prefix, or a topic outside its coproperty", () => {
    const users = parseAcl(roleAcl());
    for (const user of users) {
      for (const grant of user.grants) {
        expect(grant.topic, `${user.user} has a root or bare wildcard`).not.toMatch(/^(#|\+|gestiaph\/#|gestiaph\/\+)/);
        expect(grant.topic, `${user.user} has a readwrite on the whole prefix`).not.toMatch(/^gestiaph\/[0-9a-f-]{36}\/#$/);
        const own = /^gestiaph\/([0-9a-f-]{36})\//.exec(grant.topic)?.[1];
        const tenantOfUser = /^gestiaph\/([0-9a-f-]{36})\//.exec(user.grants[0]?.topic ?? "")?.[1];
        expect(own, `${user.user} grant without a tenant prefix`).toBe(tenantOfUser);
      }
    }
    const device = users.find((u) => u.user === "device-a");
    const agent = users.find((u) => u.user === "agent-a");
    expect(device?.grants.some((g) => g.mode === "readwrite")).toBe(false);
    expect(agent?.grants.some((g) => g.mode === "readwrite")).toBe(false);
  });

  test("a device of coproperty B cannot publish or subscribe in coproperty A", () => {
    const deviceB = parseAcl(roleAcl()).find((u) => u.user === "device-b");
    expect(deviceB?.grants.every((g) => g.topic.startsWith(`gestiaph/${COPROPERTY_B}/`))).toBe(true);
    // deviceB's grants are scoped to B; checked against A's topics they never match.
    expect(canPublish(deviceB, `gestiaph/${COPROPERTY_A}/access/event/device-b`)).toBe(false);
    expect(canSubscribe(deviceB, `gestiaph/${COPROPERTY_A}/access/command/door-1`)).toBe(false);
  });

  test("there is no default role: provisioning without one is refused and writes no ACL (#257, CTO)", () => {
    const box = sandbox();
    expect(provision(box, ["legacy-a", COPROPERTY_A]).exitCode).toBe(2);
    expect(existsSync(join(box.dir, "secrets", "acl"))).toBe(false);
  });

  test("a device needs at least one door, an agent takes none, and a door cannot be a wildcard", () => {
    const box = sandbox();
    expect(provision(box, ["device-x", COPROPERTY_A, "device"]).exitCode).toBe(2);
    expect(provision(box, ["device-x", COPROPERTY_A, "device", "#"]).exitCode).toBe(2);
    expect(provision(box, ["device-x", COPROPERTY_A, "device", "door+1"]).exitCode).toBe(2);
    expect(provision(box, ["agent-x", COPROPERTY_A, "agent", "door-1"]).exitCode).toBe(2);
    expect(existsSync(join(box.dir, "secrets", "acl"))).toBe(false);
  });

  test("an unknown role is refused and writes no ACL", () => {
    for (const bad of ["admin", "#", "", "device ", "Device", "legacy"]) {
      const box = sandbox();
      expect(provision(box, ["agent-x", COPROPERTY_A, bad]).exitCode, `role ${JSON.stringify(bad)} was accepted`).toBe(2);
      expect(existsSync(join(box.dir, "secrets", "acl"))).toBe(false);
    }
  });

  test("a role argument does not bypass the agent name rule or the re-provision check", () => {
    const box = sandbox();
    expect(provision(box, ["a/b", COPROPERTY_A, "device", "door-1"]).exitCode).toBe(2);
    expect(provision(box, ["device-x", COPROPERTY_A, "device", "door-1"]).exitCode).toBe(0);
    expect(provision(box, ["device-x", COPROPERTY_B, "agent"]).exitCode).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Part B: live broker (skipped unless MQTT_TEST_HOST and MQTT_TEST_PORT are set)
// Part B: live TLS broker (skipped unless MQTT_TEST_HOST is set)
// ---------------------------------------------------------------------------

const liveHost = process.env.MQTT_TEST_HOST;
const liveTlsPort = Number(process.env.MQTT_TEST_TLS_PORT ?? 8883);
const liveCaPath = process.env.MQTT_TEST_CA;
const liveClientCertPath = process.env.MQTT_TEST_CLIENT_CERT;
const liveClientKeyPath = process.env.MQTT_TEST_CLIENT_KEY;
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
 * The broker certificate is verified against the CA in MQTT_TEST_CA and the client certificate from
 * MQTT_TEST_CLIENT_CERT / MQTT_TEST_CLIENT_KEY is presented (same approach as mqtt-cross-tenant.test.ts).
 * Rejects on TLS or socket errors and on silence, so an unreachable or non-MQTT endpoint fails the test instead of passing.
 */
function probeConnect(host: string, port: number, ca: Buffer, packet: Buffer): Promise<ProbeResult> {
  const { cert, key } = readClientCertificate();
  return new Promise((resolvePromise, reject) => {
    const socket = tlsConnect(
      { host, port, ca, cert, key, servername: "localhost", rejectUnauthorized: true },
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

/**
 * Reads the client certificate the broker requires (mTLS, #257). The probes present it so that what they exercise is
 * the username/password refusal, not the handshake; a missing variable fails loudly.
 */
function readClientCertificate(): { cert: Buffer; key: Buffer } {
  if (!liveClientCertPath || !liveClientKeyPath) {
    throw new Error("MQTT_TEST_CLIENT_CERT and MQTT_TEST_CLIENT_KEY must be set when MQTT_TEST_HOST is set");
  }
  return { cert: readFileSync(liveClientCertPath), key: readFileSync(liveClientKeyPath) };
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
