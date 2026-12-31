import { describe, expect, test } from "bun:test";
import { rateLimitIpKey } from "./client-ip.ts";

describe("rateLimitIpKey", () => {
  test("IPv4 keeps the address as the bucket identity (existing keys do not change)", () => {
    expect(rateLimitIpKey("203.0.113.7")).toBe("203.0.113.7");
  });

  test("IPv6 is aggregated to its /64: addresses inside one /64 share a bucket", () => {
    const a = rateLimitIpKey("2001:db8:1:2:3:4:5:6");
    const b = rateLimitIpKey("2001:db8:1:2::1");
    const c = rateLimitIpKey("2001:DB8:1:2:ffff::9");
    expect(a).toBe("2001:db8:1:2::/64");
    expect(b).toBe(a);
    expect(c).toBe(a);
  });

  test("IPv6 in a different /64 gets a different bucket", () => {
    expect(rateLimitIpKey("2001:db8:1:3::1")).not.toBe(rateLimitIpKey("2001:db8:1:2::1"));
  });

  test("zone id is ignored when present", () => {
    expect(rateLimitIpKey("2001:db8:1:2:aaaa:bbbb::1%25")).toBe("2001:db8:1:2::/64");
  });

  test("IPv4-mapped IPv6 is the IPv4 address", () => {
    expect(rateLimitIpKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(rateLimitIpKey("::ffff:10.0.0.1")).toBe("10.0.0.1");
  });

  test("compressed forms with leading zeros expand to the same /64", () => {
    expect(rateLimitIpKey("2001:db8::")).toBe("2001:db8:0:0::/64");
    expect(rateLimitIpKey("2001:0db8:0000:0000:0000:0000:0000:0001")).toBe("2001:db8:0:0::/64");
  });

  test("other IPv4-embedding forms are keyed on their IPv4, not on a shared /64", () => {
    expect(rateLimitIpKey("::203.0.113.7")).toBe("203.0.113.7");
    expect(rateLimitIpKey("::ffff:0:203.0.113.7")).toBe("203.0.113.7");
    expect(rateLimitIpKey("64:ff9b::203.0.113.7")).toBe("203.0.113.7");
    expect(rateLimitIpKey("::203.0.113.7")).not.toBe(rateLimitIpKey("::198.51.100.9"));
  });

  test("malformed or empty input keeps its own key instead of sharing one", () => {
    expect(rateLimitIpKey("not-an-ip")).toBe("not-an-ip");
    expect(rateLimitIpKey("")).toBe("");
    expect(rateLimitIpKey("2001:db8::1::2")).toBe("2001:db8::1::2");
  });
});
