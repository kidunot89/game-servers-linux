output "droplet_ip" {
  description = "Public IP address of the Terraria server droplet"
  value       = digitalocean_droplet.terraria-droplet.ipv4_address
}

output "droplet_id" {
  description = "ID of the Terraria server droplet"
  value       = digitalocean_droplet.terraria-droplet.id
}

output "droplet_urn" {
  description = "URN of the Terraria server droplet"
  value       = digitalocean_droplet.terraria-droplet.urn
}

output "project_id" {
  description = "ID of the DigitalOcean project"
  value       = digitalocean_project.terraria-project.id
}
