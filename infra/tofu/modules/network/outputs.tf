output "vpc_id" {
  description = "VPC uuid, used by the cluster and database modules."
  value       = digitalocean_vpc.main.id
}
