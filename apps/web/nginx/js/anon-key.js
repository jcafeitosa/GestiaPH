// Rate-limit key for the anonymous zone (RF-055). Loaded by nginx's njs module (js_import in the web template).
//
// IPv6 clients are counted per /64, not per address: one subscriber usually owns a whole /64, so a per-/128 key lets
// one client rotate addresses to escape the limit. IPv4 keeps the full address. This mirrors the API side
// (apps/api/src/security/client-ip.ts rateLimitIpKey), so the edge and the API bucket the same clients together.
//
// The MCP event-stream GET is tenant-authenticated: it returns "" so nginx does not count it (limit_req skips empty keys).

var MCP_STREAM = /^\/v1\/(agents|integrations\/openbot)\/mcp$/;

// Expands an IPv6 literal (possibly compressed with "::") into eight 16-bit numbers. Returns null if malformed.
function expandIPv6(ip) {
    var zone = ip.indexOf("%");
    if (zone >= 0) ip = ip.slice(0, zone);
    var halves = ip.split("::");
    if (halves.length > 2) return null;
    var head = halves[0] ? halves[0].split(":") : [];
    var tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    var missing = 8 - head.length - tail.length;
    if (halves.length === 1 && missing !== 0) return null;
    if (halves.length === 2 && missing < 1) return null;
    var groups = [];
    var i;
    for (i = 0; i < head.length; i++) groups.push(head[i]);
    for (i = 0; i < (halves.length === 2 ? missing : 0); i++) groups.push("0");
    for (i = 0; i < tail.length; i++) groups.push(tail[i]);
    var out = [];
    for (i = 0; i < groups.length; i++) {
        if (!/^[0-9a-fA-F]{1,4}$/.test(groups[i])) return null;
        out.push(parseInt(groups[i], 16));
    }
    return out.length === 8 ? out : null;
}

// Key for one client address: IPv4 as-is, IPv6 as its /64 prefix, anything unparseable kept verbatim.
function rateKey(addr) {
    if (addr.indexOf(":") < 0) return addr;
    // IPv4-mapped (::ffff:a.b.c.d) is an IPv4 client on a dual-stack socket.
    var mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(addr);
    if (mapped) return mapped[1];
    var groups = expandIPv6(addr);
    if (!groups) return addr;
    return groups.slice(0, 4).map(function (g) { return g.toString(16); }).join(":") + "::/64";
}

function anonKey(r) {
    if (r.method === "GET" && MCP_STREAM.test(r.uri)) return "";
    return rateKey(r.remoteAddress);
}

export default { anonKey: anonKey, rateKey: rateKey, expandIPv6: expandIPv6 };
