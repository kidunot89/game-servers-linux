# Factorio Dedicated Server - Claude Code Context

## Project Overview

This project provides Infrastructure as Code (IaC) for deploying a Factorio dedicated server using:
- **Terraform** for cloud infrastructure provisioning (DigitalOcean)
- **Ansible** for server configuration and game server setup

The server runs as a systemd service with automatic restart and scheduled save backups.

**Note:** This server may run alongside Palworld and Terraria servers on the same machine (local deployment).

## Project Structure

```
factorio-dedicated-server-linux/
├── ansible/
│   ├── inventory.yml              # Host definitions (local or Terraform-generated)
│   ├── playbook.yml               # Main playbook entry point
│   ├── ansible.cfg                # Ansible configuration
│   ├── .ansible-lint              # Linting configuration
│   └── roles/
│       ├── requirements.yml       # Ansible Galaxy dependencies
│       └── factorio/              # Main server configuration role
│           ├── defaults/main.yml  # Default variables (server settings, ports, etc.)
│           ├── handlers/main.yml  # Service handlers
│           ├── tasks/
│           │   ├── main.yml               # Task orchestration
│           │   ├── ansible_debian.yml     # Debian-specific setup
│           │   ├── ansible_ubuntu.yml     # Ubuntu-specific setup
│           │   ├── ansible_ufw_firewall.yml # Firewall configuration
│           │   └── ansible_factorio.yml   # Factorio server setup
│           └── templates/
│               ├── factorio_server_settings.j2   # server-settings.json
│               ├── factorio_adminlist.j2         # server-adminlist.json
│               ├── factorio_systemd_service.j2   # Systemd unit file
│               └── factorio_maintenance_script.j2 # Backup script
├── terraform/
│   ├── main.tf           # DigitalOcean resources and Ansible integration
│   ├── variables.tf      # Terraform variable definitions
│   ├── outputs.tf        # Output values (IP addresses, etc.)
│   └── terraform.tfvars  # Sensitive values (DO NOT COMMIT)
└── CLAUDE.md
```

## Key Differences from Other Server Projects

| Aspect | Factorio | Terraria | Palworld |
|--------|----------|----------|----------|
| Installation | Direct download from factorio.com | Direct download | SteamCMD |
| Default Port | 34197/UDP | 7777/TCP | 8211/UDP |
| Install Location | /opt/factorio | ~/terraria-server | ~/.steam/... |
| Config Format | JSON | Plain text | INI |
| Resource Needs | ~2-4GB RAM | ~1-2GB RAM | ~8GB RAM |

## Key Configuration Files

### Ansible Defaults (`ansible/roles/factorio/defaults/main.yml`)
- **Firewall ports**: `ufw_factorio_server.port` (default: 34197/UDP)
- **Server version**: `factorio_version` (update for new releases)
- **Systemd service**: Restart policy, memory limits
- **Server settings**: All `factorio_server_config` options for server-settings.json

### Inventory Variables (`ansible/inventory.yml`)
```yaml
factorio_server_name: "My Factory"
factorio_server_description: "A friendly server"
factorio_max_players: 16
factorio_port: 34197
factorio_game_password: ""
factorio_visibility_public: false
factorio_visibility_lan: true
factorio_autosave_interval: 10
factorio_autosave_slots: 5
factorio_auto_pause: true
factorio_admins: ["username1", "username2"]
```

## Common Tasks

### Deploy to DigitalOcean
```bash
cd terraform
terraform init
terraform apply -auto-approve
```

### Run Ansible on Local Server (192.168.0.49)
```bash
cd ansible
ansible-galaxy collection install -r roles/requirements.yml --force
ansible-playbook -i inventory.yml playbook.yml
```

### Manage Server Service
```bash
# Start server (runs backup first via ExecStartPre)
systemctl start factorio.service

# Stop server
systemctl stop factorio.service

# Check status
systemctl status factorio.service

# View logs
journalctl -u factorio.service -f
```

## Important Notes

- Factorio headless server downloaded from `https://www.factorio.com/get-download/{VERSION}/headless/linux64`
- Save files stored in `/opt/factorio/saves/`
- Backups stored in `/home/factorio/factorio_backups/`
- Initial map created automatically if no save exists
- Uses `--start-server-load-latest` to load most recent save
- Requires glibc 2.31+ (Ubuntu 20.04+, Debian 11+)

## Factorio-Specific Features

- **Auto-pause**: Game pauses when no players connected (configurable)
- **Autosave**: Automatic saves at configurable intervals
- **Admin list**: Specified users get admin commands
- **LAN visibility**: Can be visible on local network without public listing

## Dependencies

- Ansible collections: `cloud.terraform`, `community.general` (for UFW)
- Python library: `passlib` (for password hashing)
- Terraform providers: `digitalocean/digitalocean`, `ansible/ansible`, `hashicorp/time`
