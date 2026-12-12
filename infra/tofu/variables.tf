# Inputs shared by the modules. Real values live in <env>.tfvars, which is never committed (see .gitignore).
# See terraform.tfvars.example for the shape with fictitious values.

variable "environment" {
  description = "Environment name: staging or production. Local dev runs on OrbStack, not here."
  type        = string
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment must be staging or production."
  }
}

variable "region" {
  description = "DigitalOcean region slug. Chosen by Julio; check latency from Colombia and the cross-border data transfer review (Ley 1581)."
  type        = string
}

variable "name_prefix" {
  description = "Prefix for every resource name, for example gestiaph-staging."
  type        = string
}

variable "vpc_cidr" {
  description = "Private IP range of the VPC. Must not overlap with other VPCs that peer with this one."
  type        = string
}

variable "cloudflare_zone_id" {
  description = "Cloudflare zone id for the public domain. Empty disables DNS records."
  type        = string
  default     = ""
}

variable "dns_records" {
  description = "DNS records to publish through Cloudflare. Empty until the service exists (ADR-029)."
  type = map(object({
    type    = string
    content = string
    proxied = bool
  }))
  default = {}
}
