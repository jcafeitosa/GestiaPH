# Managed PostgreSQL for the platform database, private to the VPC. Roles (gestiaph_owner, gestiaph_api,
# and the relay role) are created by the owner bootstrap SQL, not here, so no role password enters state.
resource "digitalocean_database_cluster" "postgres" {
  name                 = "${var.name_prefix}-pg"
  engine               = "pg"
  version              = var.pg_version
  size                 = var.size
  region               = var.region
  node_count           = var.node_count
  private_network_uuid = var.vpc_id
}

# Only the DOKS cluster may reach the database. No public trusted sources.
resource "digitalocean_database_firewall" "postgres" {
  cluster_id = digitalocean_database_cluster.postgres.id

  rule {
    type  = "k8s"
    value = var.k8s_cluster_id
  }
}
