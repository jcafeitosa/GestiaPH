variable "name_prefix" { type = string }
variable "region" { type = string }
variable "vpc_id" { type = string }
variable "k8s_cluster_id" { type = string }

variable "pg_version" {
  description = "Managed PostgreSQL major version. The app targets PostgreSQL 19 locally; confirm the DigitalOcean offer before applying."
  type        = string
}

variable "size" {
  description = "Database node size slug. Placeholder until the budget is set."
  type        = string
  default     = "db-s-1vcpu-1gb"
}

variable "node_count" {
  description = "1 for staging. Production uses a standby node for failover."
  type        = number
  default     = 1
}
