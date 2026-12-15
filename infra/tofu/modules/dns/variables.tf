variable "zone_id" {
  type = string
}

variable "dns_records" {
  type = map(object({
    type    = string
    content = string
    proxied = bool
  }))
  default = {}
}
