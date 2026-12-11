output "host" {
  value     = digitalocean_database_cluster.postgres.private_host
  sensitive = false
}

output "port" {
  value = digitalocean_database_cluster.postgres.port
}
