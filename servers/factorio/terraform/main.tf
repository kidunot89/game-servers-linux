terraform {
  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.34"
    }
    ansible = {
      source  = "ansible/ansible"
      version = "~> 1.3"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.10"
    }
  }
}

# Set the variable value in *.tfvars file
# or using -var="do_token=..." CLI option
# export TF_VAR_do_token=...
variable "do_token" {}

# Configure the DigitalOcean Provider
provider "digitalocean" { token = var.do_token }

# Terraform automatically adds this key to any new droplets created
data "digitalocean_ssh_key" "terraform" {
  name = var.ssh_key_name
}

# Create a project resource
resource "digitalocean_project" "factorio-project" {
  name        = var.project_name
  description = var.project_description
  purpose     = var.project_purpose
  resources   = [digitalocean_droplet.factorio-droplet.urn]
}

# Create a droplet resource inside the project resource
resource "digitalocean_droplet" "factorio-droplet" {
  name    = var.droplet_name
  image   = var.droplet_image
  region  = var.droplet_region
  size    = var.droplet_size
  tags    = var.droplet_tags
  backups = var.droplet_backups
  ssh_keys = [
    data.digitalocean_ssh_key.terraform.id
  ]
}

resource "time_sleep" "wait_20_seconds" {
  depends_on      = [digitalocean_droplet.factorio-droplet]
  create_duration = "20s"
}

# Create a dynamic inventory
resource "ansible_host" "droplet_instance" {
  name   = digitalocean_droplet.factorio-droplet.ipv4_address
  groups = ["factorio_servers"]
  variables = {
    ansible_user                 = var.ansible_user
    ansible_ssh_private_key_file = var.ansible_ssh_key
    ansible_python_interpreter   = var.ansible_python
  }
  depends_on = [time_sleep.wait_20_seconds]
}

resource "terraform_data" "ansible_inventory" {
  provisioner "local-exec" {
    command = "ansible-inventory -i ../ansible/inventory.yml --graph --vars"
  }
  depends_on = [ansible_host.droplet_instance]
}

resource "terraform_data" "ansible_playbook" {
  provisioner "local-exec" {
    command = "ANSIBLE_HOST_KEY_CHECKING=False ansible-playbook -i ../ansible/inventory.yml ../ansible/playbook.yml"
  }
  depends_on = [terraform_data.ansible_inventory]
}
