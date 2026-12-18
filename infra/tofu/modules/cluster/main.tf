# DOKS cluster with the platform and realtime pools (ADR-033 section 1).
# The agents pool is NOT defined here: its sandbox runtime is an open decision (see ADR-033, section 2).
data "digitalocean_kubernetes_versions" "current" {
  # Latest supported minor line, read from the provider at plan time.
}

resource "digitalocean_kubernetes_cluster" "main" {
  name           = "${var.name_prefix}-doks"
  region         = var.region
  version        = data.digitalocean_kubernetes_versions.current.latest_version
  vpc_uuid       = var.vpc_id
  cluster_subnet = var.cluster_subnet
  service_subnet = var.service_subnet
  auto_upgrade   = true
  surge_upgrade  = true
  ha             = var.ha_control_plane

  node_pool {
    name       = "platform"
    size       = var.platform_node_size
    auto_scale = true
    min_nodes  = var.platform_min_nodes
    max_nodes  = var.platform_max_nodes
    labels     = { pool = "platform" }
  }
}

# Realtime pool: separate resource, because DOKS allows one node_pool block on the cluster itself.
resource "digitalocean_kubernetes_node_pool" "realtime" {
  cluster_id = digitalocean_kubernetes_cluster.main.id
  name       = "realtime"
  size       = var.realtime_node_size
  auto_scale = true
  min_nodes  = var.realtime_min_nodes
  max_nodes  = var.realtime_max_nodes
  labels     = { pool = "realtime" }
}
