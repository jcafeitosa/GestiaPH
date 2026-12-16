variable "name_prefix" { type = string }
variable "region" { type = string }
variable "vpc_id" { type = string }

# Pod and service ranges of the DOKS cluster (#980 / GES-97). The web nginx trusts X-Forwarded-For only from
# cluster_subnet (apps/web/nginx/templates/default.conf.template), so keep the two in sync. Both must stay
# outside the VPC range (vpc_cidr). Changing cluster_subnet after creation recreates the cluster.
variable "cluster_subnet" {
  description = "Pod CIDR of the DOKS cluster (overlay network). Trusted by the web nginx for the ingress peer."
  type        = string
  default     = "10.244.0.0/16"
}

variable "service_subnet" {
  description = "Service CIDR of the DOKS cluster. Not trusted by nginx."
  type        = string
  default     = "10.245.0.0/16"
}

variable "ha_control_plane" {
  type    = bool
  default = false
}

variable "platform_node_size" {
  description = "Droplet size slug for the platform pool. Placeholder until the budget is set by Julio."
  type        = string
  default     = "s-2vcpu-4gb"
}
variable "platform_min_nodes" {
  type    = number
  default = 2
}
variable "platform_max_nodes" {
  type    = number
  default = 4
}

variable "realtime_node_size" {
  type    = string
  default = "s-2vcpu-4gb"
}
variable "realtime_min_nodes" {
  type    = number
  default = 1
}
variable "realtime_max_nodes" {
  type    = number
  default = 2
}
