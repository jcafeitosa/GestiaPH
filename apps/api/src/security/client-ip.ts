import { isIP } from "node:net";

/** Expands an IPv6 literal (without zone id) to eight 16-bit groups. Returns null when it is not valid. */
function expandIpv6(ip: string): number[] | null {
  let s = ip;
  if (s.includes(".")) {
    // Embedded dotted IPv4 tail (::ffff:203.0.113.7): turn it into two hex groups first.
    const cut = s.lastIndexOf(":");
    const octets = s.slice(cut + 1).split(".").map(Number);
    if (octets.length !== 4 || octets.some((o) => !Number.isInteger(o) || o < 0 || o > 255)) return null;
    const [a = 0, b = 0, c = 0, d = 0] = octets;
    s = `${s.slice(0, cut + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const groups = (part: string): number[] => (part === "" ? [] : part.split(":").map((g) => Number.parseInt(g, 16)));
  const head = groups(halves[0] ?? "");
  if (halves.length === 1) return head.length === 8 ? head : null;
  const tail = groups(halves[1] ?? "");
  const fill = 8 - head.length - tail.length;
  if (fill < 1) return null;
  return [...head, ...new Array<number>(fill).fill(0), ...tail];
}

/**
 * Rate-limit identity for a client IP. IPv4 keeps the address as is. IPv6 is aggregated to its /64: a host
 * usually owns a whole /64, so keying on the full /128 lets one client rotate addresses to get fresh buckets.
 * IPv6 forms that embed an IPv4 address (mapped, translated, compatible, NAT64 well-known) use that IPv4 address. Anything that is not an IP is returned unchanged, so
 * malformed input keeps its own bucket rather than sharing one.
 */
export function rateLimitIpKey(raw: string): string {
  const ip = raw.trim();
  const bare = ip.split("%")[0] ?? "";
  if (isIP(bare) !== 6) return ip;
  const groups = expandIpv6(bare);
  if (!groups) return ip;
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0, g4 = 0, g5 = 0, g6 = 0, g7 = 0] = groups;
  const dotted = `${g6 >> 8}.${g6 & 0xff}.${g7 >> 8}.${g7 & 0xff}`;
  // IPv4 embedded in the low 32 bits: IPv4-mapped (::ffff:a.b.c.d), IPv4-translated (::ffff:0:a.b.c.d),
  // IPv4-compatible (::a.b.c.d), NAT64 well-known (64:ff9b::a.b.c.d). Keying them on the /64 would put distinct IPv4
  // clients into one bucket.
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && (g4 === 0xffff || g4 === 0) && (g5 === 0xffff || g5 === 0)) return dotted;
  if (g0 === 0x64 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) return dotted;
  return `${[g0, g1, g2, g3].map((g) => g.toString(16)).join(":")}::/64`;
}
