# Public DNS records in Cloudflare (ADR-029, ADR-033 section 2). Empty map creates nothing.
resource "cloudflare_dns_record" "record" {
  for_each = var.dns_records

  zone_id = var.zone_id
  name    = each.key
  type    = each.value.type
  content = each.value.content
  proxied = each.value.proxied
  ttl     = 1
}
