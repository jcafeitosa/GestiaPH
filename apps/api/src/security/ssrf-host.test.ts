// SSRF host guard (RF-179 #451): literal destination classification shared by the RTSP
// validator and the audit checkpoint sink. Pure, no I/O, no DNS.
import { describe, expect, test } from "bun:test";
import { isInternalHost } from "./ssrf-host.ts";

describe("isInternalHost: public destinations are allowed", () => {
  test("public names and public IPv4/IPv6 literals pass", () => {
    for (const host of [
      "cameras.example.com",
      "cam.property.co",
      "8.8.8.8",
      "1.1.1.1",
      "172.32.0.1", // just outside 172.16/12
      "100.128.0.1", // just outside CGNAT 100.64/10
      "2606:4700:4700::1111",
      "2001:4860:4860::8888",
    ]) {
      expect(isInternalHost(host), host).toBe(false);
    }
  });
});

describe("isInternalHost: non-public IPv4 literals are refused", () => {
  test("loopback, private, link-local/metadata, CGNAT, reserved and multicast ranges", () => {
    for (const host of [
      "127.0.0.1",
      "127.53.0.9",
      "10.0.0.5",
      "10.255.255.255",
      "172.16.0.5",
      "172.31.255.1",
      "192.168.1.1",
      "169.254.169.254", // cloud metadata
      "169.254.0.1",
      "100.64.0.1",
      "100.127.255.255",
      "0.0.0.0",
      "0.1.2.3",
      "192.0.0.9",
      "192.0.2.10", // TEST-NET-1
      "198.51.100.10", // TEST-NET-2
      "203.0.113.10", // TEST-NET-3
      "198.18.0.9", // benchmarking
      "198.19.0.9",
      "224.0.0.1", // multicast
      "240.0.0.1", // reserved
      "255.255.255.255",
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("obfuscated numeric IPv4 forms that resolvers still decode are refused", () => {
    for (const host of [
      "2130706433", // 127.0.0.1 as a single decimal integer
      "0x7f000001", // 127.0.0.1 as hex
      "017700000001", // 127.0.0.1 as octal
      "127.1", // short form of 127.0.0.1
      "127.0.1", // three-part form of 127.0.0.1
      "0x7f.1", // hex first octet, short form
      "0177.0.0.1", // octal first octet
      "2852039166", // 169.254.169.254 as a single decimal integer
      "0xa9fea9fe", // 169.254.169.254 as hex
      "3232235521", // 192.168.0.1 as a single decimal integer
      "10.1", // short form of 10.0.0.1
      "0177.1", // octal + short form
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("numeric forms outside the double-overflow and octet-overflow are refused fail-closed", () => {
    for (const host of ["4294967296", "999.0.0.1", "256.256.256.256", "0x100000000"]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("public addresses in numeric forms stay allowed", () => {
    expect(isInternalHost("134744072")).toBe(false); // 8.8.8.8 as a single decimal integer
    expect(isInternalHost("8.8.2056")).toBe(false); // 8.8.8.8 in three-part form (2056 = 8*256+8)
  });
});

describe("isInternalHost: IPv6 literals", () => {
  test("loopback, unspecified, unique-local, link-local, multicast and documentation ranges are refused", () => {
    for (const host of [
      "::1",
      "::",
      "[::1]",
      "fc00::1",
      "fd12:3456::1",
      "fe80::1",
      "febf::1",
      "ff02::1",
      "2001:db8::1",
      "100::1",
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("IPv4-mapped, IPv4-compatible, Teredo and 6to4 embedding private IPv4 are refused", () => {
    for (const host of [
      "::ffff:127.0.0.1",
      "::ffff:7f00:1", // 127.0.0.1 in hex-group form
      "[::ffff:7f00:1]",
      "::ffff:a9fe:a9fe", // 169.254.169.254 mapped
      "::127.0.0.1", // IPv4-compatible
      "2001:0000::1", // Teredo
      "2002:7f00:0001::1", // 6to4 embedding 127.0.0.1
      "2002:a9fe:a9fe::1", // 6to4 embedding 169.254.169.254
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("6to4 embedding a public IPv4 is still refused (the embedding family is not trusted)", () => {
    expect(isInternalHost("2002:0808:0808::1")).toBe(true); // embeds 8.8.8.8
  });

  test("NAT64, IPv4-translated, site-local, benchmarking and ORCHID embedding/non-routable families are refused", () => {
    for (const host of [
      "64:ff9b::a9fe:a9fe", // NAT64 well-known prefix embeds 169.254.169.254
      "64:ff9b::7f00:1", // NAT64 embeds 127.0.0.1
      "64:ff9b:1::a9fe:a9fe", // NAT64 local-use prefix embeds the metadata address
      "::ffff:0:7f00:1", // IPv4-translated form embeds 127.0.0.1
      "fec0::1", // deprecated site-local
      "2001:2::1", // benchmarking 2001:2::/48
      "2001:10::1", // deprecated ORCHID 2001:10::/28
      "2001:20::1", // ORCHIDv2 2001:20::/28
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });
});

describe("isInternalHost: names that point inside a network are refused", () => {
  test("single-label names, localhost forms and internal suffixes", () => {
    for (const host of [
      "localhost",
      "localhost.",
      "localhost.localdomain",
      "sre-box",
      "printer",
      "api.internal",
      "db.corp",
      "box.lan",
      "nas.home",
      "wiki.intranet",
      "svc.cluster.local",
      "db.svc",
      "metadata.google.internal",
      "metadata",
      "instance-data",
      "IP6.LOCALHOST",
    ]) {
      expect(isInternalHost(host), host).toBe(true);
    }
  });

  test("empty, percent-encoded and trailing-dot tricks are refused", () => {
    for (const host of ["", " ", "%31%32%37.0.0.1", "127.0.0.1.", ".", ".."]) {
      expect(isInternalHost(host), JSON.stringify(host)).toBe(true);
    }
  });

  test("a trailing-dot public FQDN is still a public name", () => {
    expect(isInternalHost("cameras.example.com.")).toBe(false);
  });
});
