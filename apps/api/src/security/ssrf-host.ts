// SSRF destination guard (RF-179, #451): classifies a literal host as internal/non-public
// or public. Shared by the RTSP camera validator and the audit checkpoint sink so both
// apply the same destination policy. Pure and literal-only: it never resolves DNS, so a
// public name that resolves to a private address is covered by the egress policy of the
// environment (NetworkPolicy / egress proxy), not here — same contract as the checkpoint sink.

const INTERNAL_SUFFIX = /(^|\.)(localhost|localdomain|internal|local|lan|home|corp|intranet|svc)$/;

/** Strip brackets/trailing root dot and lowercase. Returns "" for blank input. */
function normalizeHost(host: string): string {
  let h = host.trim().toLowerCase();
  if (h.startsWith("[") && h.endsWith("]")) h = h.slice(1, -1);
  while (h.endsWith(".")) h = h.slice(0, -1);
  return h;
}

function isNonPublicIpv4(a: number, b: number, c: number): boolean {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT 100.64/10
    (a === 169 && b === 254) || // link-local incl. cloud metadata 169.254.169.254
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) || // 192.0.0.0/24 incl. TEST-NET-1 (192.0.2.0/24) and NAT64 service
    (a === 192 && b === 88 && c === 99) || // 192.88.99.0/24 deprecated 6to4 relay
    (a === 198 && b === 51 && c === 100) || // TEST-NET-2
    (a === 203 && b === 0 && c === 113) || // TEST-NET-3
    (a === 198 && (b === 18 || b === 19)) || // benchmarking 198.18/15
    a >= 224 // multicast 224/4 and reserved 240/4 (incl. broadcast)
  );
}

/**
 * Candidate values for one numeric inet_aton part. A leading-zero part is octal to
 * inet_aton resolvers (ffmpeg/glibc) but decimal to other stacks, so both readings are
 * candidates and the caller blocks when ANY candidate address is non-public.
 */
function numericPartCandidates(part: string): number[] | null {
  if (/^0x[0-9a-f]+$/i.test(part)) {
    const v = Number.parseInt(part.slice(2), 16);
    return Number.isFinite(v) ? [v] : null;
  }
  if (!/^[0-9]+$/.test(part)) return null;
  if (part.length > 1 && part.startsWith("0") && /^[0-7]+$/.test(part)) {
    return [Number.parseInt(part, 8), Number.parseInt(part, 10)];
  }
  return [Number.parseInt(part, 10)];
}

function isNumericForm(host: string): boolean {
  return host.length > 0 && host.split(".").every((p) => /^0x[0-9a-f]+$/i.test(p) || /^[0-9]+$/.test(p));
}

/**
 * inet_aton forms: 1 part = 32 bits, 2 parts = 8+24, 3 parts = 8+8+16, 4 parts = 8 each.
 * Returns candidate [a,b,c,d] tuples, or null when the form is numeric but invalid
 * (overflow) — the caller fails closed on null.
 */
function inetAtonCandidates(host: string): Array<[number, number, number, number]> | null {
  const parts = host.split(".");
  if (parts.length > 4) return null;
  const cand: number[][] = [];
  for (const part of parts) {
    const candidates = numericPartCandidates(part);
    if (candidates === null) return null;
    cand.push(candidates);
  }
  const out: Array<[number, number, number, number]> = [];
  const combine = (i: number, acc: number[]): void => {
    if (i === cand.length) {
      const [p0 = 0, p1 = 0, p2 = 0, p3 = 0] = acc;
      if (parts.length === 1) out.push([p0 >>> 24, (p0 >>> 16) & 0xff, (p0 >>> 8) & 0xff, p0 & 0xff]);
      else if (parts.length === 2) out.push([p0, (p1 >>> 16) & 0xff, (p1 >>> 8) & 0xff, p1 & 0xff]);
      else if (parts.length === 3) out.push([p0, p1, (p2 >>> 8) & 0xff, p2 & 0xff]);
      else out.push([p0, p1, p2, p3]);
      return;
    }
    for (const v of cand[i] ?? []) combine(i + 1, [...acc, v]);
  };
  combine(0, []);
  // Overflow in any part makes the whole form invalid for our purposes (fail closed).
  const limits = parts.length === 1 ? [0xffffffff] : parts.length === 2 ? [0xff, 0xffffff] : parts.length === 3 ? [0xff, 0xff, 0xffff] : [0xff, 0xff, 0xff, 0xff];
  for (let i = 0; i < cand.length; i++) {
    const limit = limits[i] ?? 0xff;
    if ((cand[i] ?? []).some((v) => v > limit)) return null;
  }
  return out;
}

function parseIpv6Groups(host: string): number[] | null {
  let h = host;
  // Embedded dotted IPv4 tail (::ffff:127.0.0.1): convert to two hex groups.
  if (h.includes(".")) {
    const lastColon = h.lastIndexOf(":");
    if (lastColon < 0) return null;
    const tail = h.slice(lastColon + 1);
    const cands = inetAtonCandidates(tail);
    const first = cands?.[0];
    if (!first) return null;
    const [a, b, c, d] = first;
    h = `${h.slice(0, lastColon)}:${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = h.split("::");
  if (halves.length > 2) return null;
  const parseHalf = (s: string): number[] | null => {
    if (s === "") return [];
    const groups: number[] = [];
    for (const g of s.split(":")) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      groups.push(Number.parseInt(g, 16));
    }
    return groups;
  };
  const [head = "", tail2] = halves;
  if (tail2 === undefined) {
    const groups = parseHalf(head);
    return groups && groups.length === 8 ? groups : null;
  }
  const left = parseHalf(head);
  const right = parseHalf(tail2);
  if (!left || !right || left.length + right.length > 7) return null;
  return [...left, ...Array.from({ length: 8 - left.length - right.length }, () => 0), ...right];
}

function isNonPublicIpv6(g: number[]): boolean {
  const [g0 = 0, g1 = 0, g2 = 0, g3 = 0] = g;
  if (g.every((x) => x === 0)) return true; // :: unspecified
  // ::/64 reserved space: loopback ::1, IPv4-compatible ::a.b.c.d, IPv4-mapped
  // ::ffff:a.b.c.d and IPv4-translated ::ffff:0:a.b.c.d all embed an IPv4 here.
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0) return true;
  if ((g0 & 0xfe00) === 0xfc00) return true; // unique-local fc00::/7
  if ((g0 & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
  if ((g0 & 0xffc0) === 0xfec0) return true; // site-local fec0::/10 (deprecated)
  if ((g0 & 0xff00) === 0xff00) return true; // multicast ff00::/8
  if (g0 === 0x2001 && g1 === 0x0db8) return true; // documentation 2001:db8::/32
  if (g0 === 0x2001 && g1 === 0x0000) return true; // Teredo 2001::/32 embeds IPv4
  if (g0 === 0x2001 && g1 === 0x0002 && g2 === 0) return true; // benchmarking 2001:2::/48
  if (g0 === 0x2001 && ((g1 & 0xfff0) === 0x0010 || (g1 & 0xfff0) === 0x0020)) return true; // ORCHID 2001:10::/28 and ORCHIDv2 2001:20::/28
  if (g0 === 0x2002) return true; // 6to4 2002::/16 embeds IPv4: family refused wholesale
  if (g0 === 0x0064 && g1 === 0xff9b) return true; // NAT64 64:ff9b::/96 (well-known) and 64:ff9b:1::/48 (local-use) embed IPv4: family refused wholesale
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true; // discard 100::/64
  return false;
}

/**
 * True when the literal host points inside a network or is not a public destination:
 * non-public IPv4 (incl. inet_aton numeric forms), non-public IPv6 families, single-label
 * names, internal suffixes, and malformed/percent-encoded hosts (fail closed).
 */
export function isInternalHost(rawHost: string): boolean {
  const host = normalizeHost(rawHost);
  if (!host || host.includes("%") || host.startsWith(".") || host.includes("..")) return true;
  if (host.includes(":")) {
    const groups = parseIpv6Groups(host);
    return groups === null || isNonPublicIpv6(groups);
  }
  if (isNumericForm(host)) {
    const candidates = inetAtonCandidates(host);
    if (candidates === null) return true;
    return candidates.some(([a, b, c]) => isNonPublicIpv4(a, b, c));
  }
  if (!host.includes(".")) return true; // single-label name (localhost, metadata, …)
  return INTERNAL_SUFFIX.test(host);
}
