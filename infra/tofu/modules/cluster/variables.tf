variable "name_prefix" { type = string }
variable "region" { type = string }
variable "vpc_id" { type = string }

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
