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
    // Embedded dotted IPv4 tail (::ffff:203.0.113.7): turn it into two hex groups first.
    if (ip.indexOf(".") >= 0) {
        var cut = ip.lastIndexOf(":");
        if (cut < 0) return null;
        var octets = ip.slice(cut + 1).split(".");
        if (octets.length !== 4) return null;
        var v = [];
        for (var k = 0; k < 4; k++) {
            if (!/^\d{1,3}$/.test(octets[k])) return null;
            var n = parseInt(octets[k], 10);
            if (n > 255) return null;
            v.push(n);
        }
        ip = ip.slice(0, cut + 1) + ((v[0] << 8) | v[1]).toString(16) + ":" + ((v[2] << 8) | v[3]).toString(16);
    }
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
// Same rule as rateLimitIpKey in apps/api/src/security/client-ip.ts: IPv6 forms that embed an IPv4 address (mapped,
// translated, compatible, NAT64 well-known) are keyed on that IPv4 address, so the edge and the API bucket alike.
function rateKey(addr) {
    if (addr.indexOf(":") < 0) return addr;
    var g = expandIPv6(addr);
    if (!g) return addr;
    var dotted = (g[6] >> 8) + "." + (g[6] & 255) + "." + (g[7] >> 8) + "." + (g[7] & 255);
    // IPv4 in the low 32 bits: ::ffff:a.b.c.d, ::ffff:0:a.b.c.d, ::a.b.c.d (and ::0:ffff:a.b.c.d, as the API does).
    if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 &&
        (g[4] === 0xffff || g[4] === 0) && (g[5] === 0xffff || g[5] === 0)) return dotted;
    // NAT64 well-known prefix 64:ff9b::a.b.c.d.
    if (g[0] === 0x64 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) return dotted;
    return g.slice(0, 4).map(function (x) { return x.toString(16); }).join(":") + "::/64";
}

function anonKey(r) {
    if (r.method === "GET" && MCP_STREAM.test(r.uri)) return "";
    return rateKey(r.remoteAddress);
}

export default { anonKey: anonKey, rateKey: rateKey, expandIPv6: expandIPv6 };
