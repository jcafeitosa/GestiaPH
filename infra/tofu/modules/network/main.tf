# Private network for one environment. Every DOKS cluster and Managed Database joins this VPC.
resource "digitalocean_vpc" "main" {
  name     = "${var.name_prefix}-vpc"
  region   = var.region
  ip_range = var.vpc_cidr
}
