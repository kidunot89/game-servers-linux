output "droplet_ip" {
  description = "Public IP address of the Factorio server droplet"
  value       = digitalocean_droplet.factorio-droplet.ipv4_address
}

output "droplet_id" {
  description = "ID of the Factorio server droplet"
  value       = digitalocean_droplet.factorio-droplet.id
}

output "droplet_urn" {
  description = "URN of the Factorio server droplet"
  value       = digitalocean_droplet.factorio-droplet.urn
}

output "project_id" {
  description = "ID of the DigitalOcean project"
  value       = digitalocean_project.factorio-project.id
}
