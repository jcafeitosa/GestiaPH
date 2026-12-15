output "cluster_id" {
  description = "DOKS cluster uuid, used by the database firewall rule."
  value       = digitalocean_kubernetes_cluster.main.id
}

output "cluster_name" {
  value = digitalocean_kubernetes_cluster.main.name
}
