# Project variables
variable "project_name" {
  description = "Project name"
  default     = "terraria-linux-dedicated-server-project"
  type        = string
}

variable "project_description" {
  description = "Project description"
  default     = "Terraria Dedicated Server on a Digital Ocean Droplet"
  type        = string
}

variable "project_purpose" {
  description = "Project purpose"
  default     = "Terraria Dedicated Server to play with friends"
  type        = string
}

# SSH key name in DigitalOcean
variable "ssh_key_name" {
  description = "Name of the SSH key in DigitalOcean"
  default     = "terraria-pub-key"
  type        = string
}

# Droplet variables
variable "droplet_name" {
  description = "Droplet name"
  default     = "terraria-dedicated-server-droplet"
  type        = string
}

variable "droplet_image" {
  description = "Droplet OS image identifier"
  default     = "ubuntu-24-04-x64"
  type        = string
}

variable "droplet_region" {
  description = "Droplet region identifier"
  default     = "nyc3"
  type        = string
}

variable "droplet_size" {
  description = "Droplet size identifier (Terraria needs less resources than Palworld)"
  default     = "s-2vcpu-2gb"
  type        = string
}

variable "droplet_tags" {
  description = "Tags for the DigitalOcean Droplet"
  default     = ["terraria", "game-server"]
  type        = list(string)
}

variable "droplet_backups" {
  description = "Droplet Backups"
  default     = false
  type        = bool
}

# Ansible variables
variable "ansible_user" {
  type        = string
  description = "Ansible user used to connect to the instance"
  default     = "root"
}

variable "ansible_ssh_key" {
  type        = string
  description = "Path to the SSH key file associated with the ansible_user"
  default     = "~/.ssh/terraria"
}

variable "ansible_python" {
  type        = string
  description = "Path to python executable that Ansible should use"
  default     = "/usr/bin/python3"
}
