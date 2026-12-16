// M43 edge rules from the template rendered by the web image.
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CONF = readFileSync(join(import.meta.dir, "../../../nginx/templates/default.conf.template"), "utf8");

/** The regex of the legacy-shape location, as nginx sees it (PCRE, quoted). */
function legacyPattern(): RegExp {
  const match = CONF.match(/location ~ "(\^\/v1\/public\/vendor-bids\/[^"]+)"\s*\{[^}]*return 404;/);
  if (!match?.[1]) throw new Error("no legacy vendor-bid location in the nginx template");
  return new RegExp(match[1]);
}

describe("legacy token-in-path shapes", () => {
  test("a 404 location for /v1/public/vendor-bids/ that does not log the request", () => {
    expect(CONF).toMatch(/location ~ "\^\/v1\/public\/vendor-bids\/[^"]*"\s*\{\s*access_log off;\s*return 404;\s*\}/);
  });

  test("the legacy pattern matches the old shapes and nothing the API serves", () => {
    const legacy = legacyPattern();
    expect(legacy.test("/v1/public/vendor-bids/some-token")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/some-token/submit")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/lookup/extra")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/submit-extra")).toBe(true);
    expect(legacy.test("/v1/public/vendor-bids/lookup")).toBe(false);
    expect(legacy.test("/v1/public/vendor-bids/submit")).toBe(false);
    expect(legacy.test("/v1/vendor-bids")).toBe(false);
  });
});

describe("the invitation page is not logged", () => {
  test("one vendor portal location serves the SPA without redirecting out of its protected context", () => {
    const locations = [
      ...CONF.matchAll(/^[ \t]*location\s+(?:(\^~)\s+)?(?:\/proveedor\/|"\/proveedor\/")\s*\{([\s\S]*?)^[ \t]*\}/gm),
    ];
    expect(locations).toHaveLength(1);
    const [portal] = locations;
    expect(portal?.[1]).toBe("^~");
    const directives = portal?.[2] ?? "";

    expect(directives).toMatch(/^\s*access_log\s+off\s*;/m);
    expect(directives).toMatch(/^\s*try_files\s+\/index\.html\s+=404\s*;/m);
    expect(directives).toMatch(/^\s*add_header\s+X-Content-Type-Options\s+"nosniff"\s+always\s*;/m);
    expect(directives).toMatch(/^\s*add_header\s+X-Frame-Options\s+"DENY"\s+always\s*;/m);
    expect(directives).toMatch(/^\s*add_header\s+Referrer-Policy\s+"no-referrer"\s+always\s*;/m);
    expect(directives).toMatch(/^\s*add_header\s+X-Robots-Tag\s+"noindex, nofollow"\s+always\s*;/m);
    expect(directives).toMatch(/^\s*add_header\s+Content-Security-Policy\s+"[^"\n]+"\s+always\s*;/m);
    // #453: a location with add_header drops server-level headers, so HSTS must be repeated here.
    expect(directives).toMatch(/^\s*add_header\s+Strict-Transport-Security\s+"max-age=31536000; includeSubDomains"\s+always\s*;/m);
  });
});

describe("edge hardening (#453)", () => {
  test("the server sends HSTS and listens on the unprivileged port 8080", () => {
    expect(CONF).toMatch(/add_header\s+Strict-Transport-Security\s+"max-age=31536000; includeSubDomains"\s+always\s*;/);
    expect(CONF).toMatch(/^\s*listen\s+8080\s*;/m);
    expect(CONF).not.toMatch(/^\s*listen\s+80\s*;/m);
  });
});

// #980 / GES-97: the ranges trusted for X-Forwarded-For are exactly the DOKS pod subnet and the VPC.
const REPO_ROOT = join(import.meta.dir, "../../../../../");
const CLUSTER_VARIABLES = readFileSync(join(REPO_ROOT, "infra/tofu/modules/cluster/variables.tf"), "utf8");
const TFVARS_EXAMPLE = readFileSync(join(REPO_ROOT, "infra/tofu/terraform.tfvars.example"), "utf8");
const NGINX_CONF = readFileSync(join(REPO_ROOT, "apps/web/nginx.conf"), "utf8");

function trustedRanges(text: string): string[] {
  return [...text.matchAll(/^\s*set_real_ip_from\s+([^;\s]+)\s*;/gm)].map((m) => m[1] ?? "");
}

describe("real client IP trust (#980)", () => {
  const podSubnet = CLUSTER_VARIABLES.match(/variable "cluster_subnet"[\s\S]*?default\s*=\s*"([^"]+)"/)?.[1];
  const vpcCidr = TFVARS_EXAMPLE.match(/^vpc_cidr\s*=\s*"([^"]+)"/m)?.[1];

  test("the cluster module pins the DOKS pod subnet to a range outside the VPC", () => {
    expect(podSubnet).toBe("10.244.0.0/16");
    expect(vpcCidr).toBe("10.20.0.0/16");
    expect(CLUSTER_VARIABLES).toMatch(/variable "service_subnet"[\s\S]*?default\s*=\s*"10\.245\.0\.0\/16"/);
  });

  test("the template trusts exactly the pod subnet and the VPC, never 10.0.0.0/8", () => {
    expect(trustedRanges(CONF)).toEqual([podSubnet, vpcCidr]);
    expect(trustedRanges(CONF)).not.toContain("10.0.0.0/8");
  });

  test("apps/web/nginx.conf trusts the same ranges as the shipped template", () => {
    expect(trustedRanges(NGINX_CONF)).toEqual(trustedRanges(CONF));
    expect(trustedRanges(NGINX_CONF)).not.toContain("10.0.0.0/8");
  });
});
