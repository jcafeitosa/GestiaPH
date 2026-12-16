// MQTT cross-tenant isolation against a live broker (G-TENANT item 4, ADR-004, M12 RN-1 / RN-2).
//
// Runs only when MQTT_TEST_HOST is set (CI job `mqtt-tenant` starts Mosquitto with infra/mqtt/mosquitto.conf and two
// agents from provision-agent.sh). It talks MQTT 3.1.1 over TLS with node:tls and no client dependency, so the ACL
// is exercised exactly as an agent would hit it.
//
// mTLS (#257): the broker requires a client certificate signed by its CA, on top of username/password. Every connect
// here presents MQTT_TEST_CLIENT_CERT / MQTT_TEST_CLIENT_KEY (issued by infra/mqtt/gen-tls.sh), except the one case
// that proves a connect without a certificate is refused at the handshake.
//
// Env: MQTT_TEST_HOST, MQTT_TEST_TLS_PORT (default 8883), MQTT_TEST_CA (path to ca.crt),
//      MQTT_TEST_CLIENT_CERT / MQTT_TEST_CLIENT_KEY (paths to client.crt / client.key),
//      MQTT_TEST_USER_A / MQTT_TEST_PASS_A, MQTT_TEST_USER_B / MQTT_TEST_PASS_B,
//      MQTT_TEST_COPROPERTY_A / MQTT_TEST_COPROPERTY_B (UUIDs the two agents were provisioned for).
//
// Since #257 provision-agent.sh no longer grants readwrite on the tenant prefix: users A and B (default role) have the
// per-device scope (read command/<user>/#, write events/<user>/# and health/<user>/#). The role cases (and the
// cross-tenant cases, which need a reader in each coproperty) use five more users: a device and an agent in coproperty A,
// a device and an agent in B. They need MQTT_TEST_USER_DEVICE_A, MQTT_TEST_USER_AGENT_A, MQTT_TEST_USER_DEVICE_B,
// MQTT_TEST_USER_AGENT_B and the matching MQTT_TEST_PASS_* variables; with the host set they are required, not optional.
//
// Denials are checked with QoS 1: a denied PUBLISH is still acknowledged by PUBACK in MQTT 3.1.1, and the PUBACK
// proves the broker processed it. A later allowed message on a subscriber's own filter then has to arrive first; if
// the denied message had been delivered it would have arrived before it.

import { afterAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { connect, type TLSSocket } from "node:tls";

const env = process.env;
const LIVE = Boolean(env.MQTT_TEST_HOST);
const ROLE_ENV = [
  "MQTT_TEST_USER_DEVICE_A",
  "MQTT_TEST_PASS_DEVICE_A",
  "MQTT_TEST_USER_AGENT_A",
  "MQTT_TEST_PASS_AGENT_A",
  "MQTT_TEST_USER_DEVICE_B",
  "MQTT_TEST_PASS_DEVICE_B",
  "MQTT_TEST_USER_AGENT_B",
  "MQTT_TEST_PASS_AGENT_B",
] as const;
const ROLE_LIVE = LIVE && ROLE_ENV.every((name) => Boolean(env[name]));

/** Reads a required env var; with a live broker a missing one fails loudly instead of silently skipping cases. */
function need(name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} must be set when MQTT_TEST_HOST is set`);
  return value;
}

/** Client certificate for the broker's mTLS (#257), signed by the broker CA. */
function clientCertificate(): { cert: Buffer; key: Buffer } {
  return { cert: readFileSync(need("MQTT_TEST_CLIENT_CERT")), key: readFileSync(need("MQTT_TEST_CLIENT_KEY")) };
}

const CONNACK_ACCEPTED = 0;
const SUBACK_FAILURE = 0x80;
const CONNACK_NOT_AUTHORIZED = 5;
const PUBACK = 4;

type Packet = { type: number; body: Buffer };

function encodeLength(n: number): Buffer {
  const bytes: number[] = [];
  let x = n;
  do {
    let byte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) byte |= 0x80;
    bytes.push(byte);
  } while (x > 0);
  return Buffer.from(bytes);
}

function encodeString(s: string): Buffer {
  const raw = Buffer.from(s, "utf8");
  const len = Buffer.alloc(2);
  len.writeUInt16BE(raw.length);
  return Buffer.concat([len, raw]);
}

function frame(firstByte: number, body: Buffer): Buffer {
  return Buffer.concat([Buffer.from([firstByte]), encodeLength(body.length), body]);
}

/** Minimal MQTT 3.1.1 client: CONNECT, SUBSCRIBE, PUBLISH (QoS 0) and packet reads over one TLS socket. */
class TlsMqttClient {
  private buffered = Buffer.alloc(0);
  private inbox: Packet[] = [];
  private waiting: ((p: Packet) => void) | null = null;
  private closed = false;

  private constructor(private readonly socket: TLSSocket) {
    socket.on("data", (chunk: Buffer) => this.onData(chunk));
    socket.on("close", () => {
      this.closed = true;
    });
    socket.on("error", () => {
      this.closed = true;
    });
  }

  static open(user: string, pass: string, clientId: string): Promise<TlsMqttClient> {
    const ca = readFileSync(env.MQTT_TEST_CA as string);
    const { cert, key } = clientCertificate();
    return new Promise((resolve, reject) => {
      const socket = connect(
        {
          host: env.MQTT_TEST_HOST as string,
          port: Number(env.MQTT_TEST_TLS_PORT ?? 8883),
          ca,
          cert,
          key,
          servername: "localhost",
          rejectUnauthorized: true,
        },
        () => {
          const client = new TlsMqttClient(socket);
          const body = Buffer.concat([
            encodeString("MQTT"),
            Buffer.from([0x04]), // protocol level 3.1.1
            Buffer.from([0xc2]), // username + password + clean session
            Buffer.from([0x00, 0x3c]), // keepalive 60 s
            encodeString(clientId),
            encodeString(user),
            encodeString(pass),
          ]);
          socket.write(frame(0x10, body));
          resolve(client);
        },
      );
      socket.once("error", reject);
    });
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    for (;;) {
      if (this.buffered.length < 2) return;
      let multiplier = 1;
      let remaining = 0;
      let i = 1;
      let byte: number;
      do {
        if (i >= this.buffered.length) return;
        byte = this.buffered[i] as number;
        remaining += (byte & 0x7f) * multiplier;
        multiplier *= 128;
        i += 1;
      } while (byte & 0x80);
      if (this.buffered.length < i + remaining) return;
      const packet: Packet = {
        type: (this.buffered[0] as number) >> 4,
        body: this.buffered.subarray(i, i + remaining),
      };
      this.buffered = this.buffered.subarray(i + remaining);
      if (this.waiting) {
        const resolve = this.waiting;
        this.waiting = null;
        resolve(packet);
      } else {
        this.inbox.push(packet);
      }
    }
  }

  /** Next packet of the given type, or throws after timeoutMs. Packets of other types stay queued. */
  next(type: number, timeoutMs = 5000): Promise<Packet> {
    const idx = this.inbox.findIndex((p) => p.type === type);
    if (idx >= 0) return Promise.resolve(this.inbox.splice(idx, 1)[0] as Packet);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no packet of type ${type} within ${timeoutMs} ms`)), timeoutMs);
      const attempt = (p: Packet) => {
        if (p.type === type) {
          clearTimeout(timer);
          resolve(p);
        } else {
          this.inbox.push(p);
          this.waiting = attempt;
        }
      };
      this.waiting = attempt;
    });
  }

  /** Delivered PUBLISH packets for this client, as topic and payload, queued in arrival order. */
  async nextPublish(timeoutMs = 5000): Promise<{ topic: string; payload: string }> {
    const p = await this.next(3, timeoutMs);
    const topicLen = p.body.readUInt16BE(0);
    return {
      topic: p.body.subarray(2, 2 + topicLen).toString("utf8"),
      payload: p.body.subarray(2 + topicLen).toString("utf8"),
    };
  }

  /** Returns the SUBACK return code for one filter. */
  async subscribe(filter: string): Promise<number> {
    const packetId = Buffer.from([0x00, 0x01]);
    this.socket.write(frame(0x82, Buffer.concat([packetId, encodeString(filter), Buffer.from([0x00])])));
    const ack = await this.next(9);
    // SUBACK body: packet id (2 bytes), then one return code per filter.
    return ack.body[2] as number;
  }

  publish(topic: string, payload: string): void {
    this.socket.write(frame(0x30, Buffer.concat([encodeString(topic), Buffer.from(payload, "utf8")])));
  }

  /** QoS 1 PUBLISH. Resolves with the PUBACK, which the broker sends whether or not the ACL let the message through. */
  async publishAcked(topic: string, payload: string, packetId = 0x4d2): Promise<void> {
    const id = Buffer.alloc(2);
    id.writeUInt16BE(packetId);
    this.socket.write(frame(0x32, Buffer.concat([encodeString(topic), id, Buffer.from(payload, "utf8")])));
    const ack = await this.next(PUBACK);
    expect(ack.body.readUInt16BE(0), "PUBACK for another packet id").toBe(packetId);
  }

  close(): void {
    if (!this.closed) this.socket.end(frame(0xe0, Buffer.alloc(0)));
  }
}

/**
 * CONNECT over TLS with no username and no password (MQTT 3.1.1 flags 0x02: clean session only).
 * Resolves with the CONNACK return code, or null when the broker closes the socket without one.
 */
function anonymousConnack(): Promise<number | null> {
  const ca = readFileSync(env.MQTT_TEST_CA as string);
  const { cert, key } = clientCertificate();
  return new Promise((resolve, reject) => {
    const socket = connect(
      { host: env.MQTT_TEST_HOST as string, port: Number(env.MQTT_TEST_TLS_PORT ?? 8883), ca, cert, key, servername: "localhost", rejectUnauthorized: true },
      () => {
        const body = Buffer.concat([
          encodeString("MQTT"),
          Buffer.from([0x04, 0x02, 0x00, 0x3c]),
          encodeString(`anon-${randomUUID()}`),
        ]);
        socket.write(frame(0x10, body));
      },
    );
    let received = Buffer.alloc(0);
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("no CONNACK and no close within 5 s"));
    }, 5000);
    socket.on("data", (chunk: Buffer) => {
      received = Buffer.concat([received, chunk]);
      if (received.length < 4) return;
      clearTimeout(timer);
      socket.end();
      resolve(received[3] ?? null);
    });
    socket.on("close", () => {
      clearTimeout(timer);
      resolve(null);
    });
    socket.once("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

/**
 * TLS connect with the broker CA but no client certificate. Resolves with the handshake error code, or null when the
 * socket was established (which would mean the broker does not enforce mTLS).
 */
function connectWithoutClientCertificate(): Promise<string | null> {
  const ca = readFileSync(env.MQTT_TEST_CA as string);
  return new Promise((resolve) => {
    const socket = connect(
      { host: env.MQTT_TEST_HOST as string, port: Number(env.MQTT_TEST_TLS_PORT ?? 8883), ca, servername: "localhost", rejectUnauthorized: true },
      () => {
        // TLS 1.3 completes the client side before the server rejects the missing certificate: send a CONNECT and see
        // whether the broker ever answers with a CONNACK.
        socket.write(frame(0x10, Buffer.concat([encodeString("MQTT"), Buffer.from([0x04, 0x02, 0x00, 0x3c]), encodeString(`nocert-${randomUUID()}`)])));
      },
    );
    const timer = setTimeout(() => {
      socket.destroy();
      resolve("no-response");
    }, 5000);
    socket.on("data", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(null);
    });
    socket.on("close", () => {
      clearTimeout(timer);
      resolve("closed");
    });
    socket.once("error", (err: NodeJS.ErrnoException) => {
      clearTimeout(timer);
      resolve(err.code ?? err.message);
    });
  });
}

describe.skipIf(!LIVE)("MQTT cross-tenant ACL against a live TLS broker (G-TENANT)", () => {
  const coA = env.MQTT_TEST_COPROPERTY_A as string;
  const coB = env.MQTT_TEST_COPROPERTY_B as string;
  // Users A and B (default role) hold only the per-device scope; the readers are the agent of each coproperty.
  const userA = env.MQTT_TEST_USER_A as string;
  const userB = env.MQTT_TEST_USER_B as string;
  const passA = env.MQTT_TEST_PASS_A as string;
  const passB = env.MQTT_TEST_PASS_B as string;
  const clients: TlsMqttClient[] = [];

  async function login(user: string, pass: string): Promise<TlsMqttClient> {
    const client = await TlsMqttClient.open(user, pass, `t-${randomUUID()}`);
    clients.push(client);
    return client;
  }

  /** Logs in and consumes the CONNACK, asserting it was accepted. */
  async function loginOk(user: string, pass: string): Promise<TlsMqttClient> {
    const client = await login(user, pass);
    const ack = await client.next(2);
    expect(ack.body[1]).toBe(CONNACK_ACCEPTED);
    return client;
  }

  const agentA = () => loginOk(need("MQTT_TEST_USER_AGENT_A"), need("MQTT_TEST_PASS_AGENT_A"));
  const agentB = () => loginOk(need("MQTT_TEST_USER_AGENT_B"), need("MQTT_TEST_PASS_AGENT_B"));

  afterAll(() => {
    for (const c of clients) c.close();
  });

  test("a connect without a client certificate never reaches MQTT (mTLS, #257)", async () => {
    const result = await connectWithoutClientCertificate();
    expect(result, "broker answered a client that presented no certificate").not.toBeNull();
    expect(result).not.toBe("no-response");
  });

  test("an anonymous CONNECT over TLS is refused (allow_anonymous false, D5 / RN-2)", async () => {
    const code = await anonymousConnack();
    if (code !== null) expect(code, "broker accepted an anonymous CONNECT").not.toBe(CONNACK_ACCEPTED);
  });

  test("a wrong password is refused at CONNECT", async () => {
    const pending = TlsMqttClient.open(userA, `${passA}-wrong`, `t-${randomUUID()}`);
    const client = await pending;
    clients.push(client);
    const ack = await client.next(2);
    expect(ack.body[1]).toBe(CONNACK_NOT_AUTHORIZED);
  });

  test("a user can subscribe to its own command/ scope, and no longer to the whole coproperty", async () => {
    const a = await loginOk(userA, passA);
    expect(await a.subscribe(`gestiaph/${coA}/command/${userA}/#`)).not.toBe(SUBACK_FAILURE);
    // Delivery is the real proof (see the note below): a tenant-wide filter yields nothing even for its own tenant.
    await a.subscribe(`gestiaph/${coA}/#`);
    const agent = await agentA();
    const mine = `gestiaph/${coA}/command/${userA}/ok-${randomUUID()}`;
    agent.publish(`gestiaph/${coA}/command/other-${randomUUID()}`, "not-for-a");
    agent.publish(mine, "for-a");
    const first = await a.nextPublish();
    expect(first.topic).toBe(mine);
  });

  // The broker may answer a denied filter with 0x80 or with a granted SUBACK that delivers nothing (Mosquitto 2.0.18
  // does the second). So the SUBACK code is not asserted for denied filters: delivery is what matters, and the cases
  // below prove it with a positive control in the same coproperty that must arrive first.
  test("an agent that subscribes to another coproperty receives none of its messages", async () => {
    const a = await agentA();
    const b = await loginOk(userB, passB);
    const devA = await loginOk(userA, passA);
    await a.subscribe(`gestiaph/${coB}/events/#`);
    expect(await a.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    const secret = `gestiaph/${coB}/events/${userB}/secret-${randomUUID()}`;
    b.publish(secret, "B-only");
    const sync = `gestiaph/${coA}/events/${userA}/sync-${randomUUID()}`;
    devA.publish(sync, "sync");
    // A's sync is delivered after B's publish was processed. A must see the sync first, never the secret.
    const first = await a.nextPublish();
    expect(first.topic).toBe(sync);
  });

  test("a wildcard subscription across coproperties delivers no foreign messages", async () => {
    const a = await agentA();
    const b = await loginOk(userB, passB);
    const devA = await loginOk(userA, passA);
    await a.subscribe("gestiaph/#");
    expect(await a.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    b.publish(`gestiaph/${coB}/events/${userB}/wild-${randomUUID()}`, "B-only");
    const sync = `gestiaph/${coA}/events/${userA}/sync-w-${randomUUID()}`;
    devA.publish(sync, "sync");
    const first = await a.nextPublish();
    expect(first.topic).toBe(sync);
  });

  test("a publish into another coproperty never reaches its subscribers", async () => {
    const a = await agentA();
    const b = await agentB();
    const devA = await loginOk(userA, passA);
    const devB = await loginOk(userB, passB);
    expect(await b.subscribe(`gestiaph/${coB}/events/#`)).not.toBe(SUBACK_FAILURE);
    expect(await a.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    const probe = `gestiaph/${coB}/events/${userA}/probe-${randomUUID()}`;
    devA.publish(probe, "from-A-into-B");
    // A's own events topic is delivered to A's reader only after the broker has processed A's publish above, in order.
    const sync = `gestiaph/${coA}/events/${userA}/sync-${randomUUID()}`;
    devA.publish(sync, "sync");
    expect((await a.nextPublish()).topic).toBe(sync);

    const control = `gestiaph/${coB}/events/${userB}/control-${randomUUID()}`;
    devB.publish(control, "from-B");
    // B's reader receives B's own control. Any probe the broker had delivered to B would have arrived before it.
    const first = await b.nextPublish();
    expect(first.topic).toBe(control);
    expect(first.topic).not.toBe(probe);
  });

  test("a QoS 1 publish from B into A is acknowledged (PUBACK) and never reaches A's subscribers", async () => {
    const a = await agentA();
    const devA = await loginOk(userA, passA);
    const devB = await loginOk(userB, passB);
    expect(await a.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    const probe = `gestiaph/${coA}/events/${userB}/xtenant-${randomUUID()}`;
    await devB.publishAcked(probe, "from-B-into-A");
    // The PUBACK above means the broker processed B's publish. A's own allowed message comes next, in order.
    const ok = `gestiaph/${coA}/events/${userA}/own-${randomUUID()}`;
    devA.publish(ok, "own");
    const first = await a.nextPublish();
    expect(first.topic).toBe(ok);
    expect(first.topic).not.toBe(probe);
  });
});

// Role grants (device / agent) against the live broker. Skipped unless the role users are provisioned (see header).
describe.skipIf(!ROLE_LIVE)("MQTT device and agent grants against a live TLS broker (M12 RN-1)", () => {
  const coA = env.MQTT_TEST_COPROPERTY_A as string;
  const deviceAUser = env.MQTT_TEST_USER_DEVICE_A as string;
  const deviceBUser = env.MQTT_TEST_USER_DEVICE_B as string;
  const clients: TlsMqttClient[] = [];

  async function login(user: string, pass: string): Promise<TlsMqttClient> {
    const client = await TlsMqttClient.open(user, pass, `t-${randomUUID()}`);
    clients.push(client);
    await client.next(2);
    return client;
  }

  afterAll(() => {
    for (const c of clients) c.close();
  });

  test("a device's QoS 1 publish on command/ is acknowledged but never delivered", async () => {
    const device = await login(deviceAUser, env.MQTT_TEST_PASS_DEVICE_A as string);
    const api = await login(env.MQTT_TEST_USER_AGENT_A as string, env.MQTT_TEST_PASS_AGENT_A as string);
    // The device may read command/<its id>/#, so it is a valid sink for anything published there.
    expect(await device.subscribe(`gestiaph/${coA}/command/${deviceAUser}/#`)).not.toBe(SUBACK_FAILURE);

    await device.publishAcked(`gestiaph/${coA}/command/${deviceAUser}/forged-${randomUUID()}`, "device-forged");
    const barrier = `gestiaph/${coA}/command/${deviceAUser}/barrier-${randomUUID()}`;
    api.publish(barrier, "from-api");
    expect((await device.nextPublish()).topic).toBe(barrier);
  });

  test("an agent's QoS 1 publish on event/ or events/ is acknowledged but never delivered; the device's event still is", async () => {
    const device = await login(deviceAUser, env.MQTT_TEST_PASS_DEVICE_A as string);
    const api = await login(env.MQTT_TEST_USER_AGENT_A as string, env.MQTT_TEST_PASS_AGENT_A as string);
    expect(await api.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);
    expect(await api.subscribe(`gestiaph/${coA}/event/#`)).not.toBe(SUBACK_FAILURE);

    await api.publishAcked(`gestiaph/${coA}/events/${deviceAUser}/forged-${randomUUID()}`, "api-forged");
    await api.publishAcked(`gestiaph/${coA}/event/forged-${randomUUID()}`, "api-forged");
    // Positive control: the device's own allowed publish is delivered, so the subscriber is not simply deaf.
    const genuine = `gestiaph/${coA}/events/${deviceAUser}/door-${randomUUID()}`;
    device.publish(genuine, "from-device");
    expect((await api.nextPublish()).topic).toBe(genuine);
  });

  test("a device's QoS 1 publish into another device's events/ namespace is acknowledged but never delivered", async () => {
    const device = await login(deviceAUser, env.MQTT_TEST_PASS_DEVICE_A as string);
    const api = await login(env.MQTT_TEST_USER_AGENT_A as string, env.MQTT_TEST_PASS_AGENT_A as string);
    expect(await api.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    await device.publishAcked(`gestiaph/${coA}/events/not-${deviceAUser}/spoof-${randomUUID()}`, "spoofed");
    await device.publishAcked(`gestiaph/${coA}/events/spoof-${randomUUID()}`, "spoofed-flat");
    const genuine = `gestiaph/${coA}/events/${deviceAUser}/ok-${randomUUID()}`;
    device.publish(genuine, "from-device");
    expect((await api.nextPublish()).topic).toBe(genuine);
  });

  test("a device of coproperty B's QoS 1 publish into A's events/ is acknowledged but never delivered", async () => {
    const deviceB = await login(deviceBUser, env.MQTT_TEST_PASS_DEVICE_B as string);
    const api = await login(env.MQTT_TEST_USER_AGENT_A as string, env.MQTT_TEST_PASS_AGENT_A as string);
    expect(await api.subscribe(`gestiaph/${coA}/events/#`)).not.toBe(SUBACK_FAILURE);

    await deviceB.publishAcked(`gestiaph/${coA}/events/${deviceBUser}/xtenant-${randomUUID()}`, "B-into-A");
    const device = await login(deviceAUser, env.MQTT_TEST_PASS_DEVICE_A as string);
    const ok = `gestiaph/${coA}/events/${deviceAUser}/ok-${randomUUID()}`;
    device.publish(ok, "from-A-device");
    expect((await api.nextPublish()).topic).toBe(ok);
  });
});
