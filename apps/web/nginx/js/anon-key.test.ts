import { describe, expect, test } from "bun:test";
// @ts-expect-error njs module (plain ES module, no types)
import anon from "./anon-key.js";

const { rateKey, expandIPv6 } = anon as {
  rateKey: (addr: string) => string;
  expandIPv6: (ip: string) => number[] | null;
};

describe("anonymous rate-limit key (edge, njs)", () => {
  test("IPv4 is keyed on the full address", () => {
    expect(rateKey("203.0.113.7")).toBe("203.0.113.7");
  });

  test("IPv6 is keyed on its /64: addresses in one /64 share a key", () => {
    const a = rateKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
    const b = rateKey("2001:db8:1:2:1111:2222:3333:4444");
    expect(a).toBe("2001:db8:1:2::/64");
    expect(b).toBe(a);
  });

  test("addresses in different /64s get different keys", () => {
    expect(rateKey("2001:db8:1:2::1")).not.toBe(rateKey("2001:db8:1:3::1"));
  });

  test("compressed forms are expanded before taking the /64", () => {
    expect(rateKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(rateKey("::1")).toBe("0.0.0.1");
    expect(rateKey("fd00:117::6")).toBe("fd00:117:0:0::/64");
  });

  test("IPv4-mapped addresses are keyed as the IPv4 client", () => {
    expect(rateKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  test("other IPv4-embedding forms are keyed on their IPv4, as in client-ip.ts", () => {
    expect(rateKey("::203.0.113.7")).toBe("203.0.113.7");
    expect(rateKey("::ffff:0:203.0.113.7")).toBe("203.0.113.7");
    expect(rateKey("64:ff9b::203.0.113.7")).toBe("203.0.113.7");
    expect(rateKey("::203.0.113.7")).not.toBe(rateKey("::198.51.100.9"));
  });

  test("malformed input is kept verbatim, never widened to a prefix", () => {
    expect(rateKey("2001:::1")).toBe("2001:::1");
    expect(expandIPv6("1:2:3:4:5:6:7:8:9")).toBeNull();
  });

  test("expandIPv6 fills the compressed run", () => {
    expect(expandIPv6("2001:db8::1")).toEqual([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]);
  });
});
