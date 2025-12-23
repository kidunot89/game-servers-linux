# Terraria Dedicated Server - Claude Code Context

## Project Overview

This project provides Infrastructure as Code (IaC) for deploying a Terraria dedicated server using:
- **Terraform** for cloud infrastructure provisioning (DigitalOcean)
- **Ansible** for server configuration and game server setup

The server runs as a systemd service with automatic restart and scheduled world backups.

**Note:** This server may run alongside Palworld and Factorio servers on the same machine (local deployment).

## Project Structure

```
terraria-dedicated-server-linux/
├── ansible/
│   ├── inventory.yml              # Host definitions (local or Terraform-generated)
│   ├── playbook.yml               # Main playbook entry point
│   ├── ansible.cfg                # Ansible configuration
│   ├── .ansible-lint              # Linting configuration
│   └── roles/
│       ├── requirements.yml       # Ansible Galaxy dependencies
│       └── terraria/              # Main server configuration role
│           ├── defaults/main.yml  # Default variables (server settings, ports, etc.)
│           ├── handlers/main.yml  # Service handlers
│           ├── tasks/
│           │   ├── main.yml              # Task orchestration
│           │   ├── ansible_debian.yml    # Debian-specific setup
│           │   ├── ansible_ubuntu.yml    # Ubuntu-specific setup
│           │   ├── ansible_ufw_firewall.yml # Firewall configuration
│           │   └── ansible_terraria.yml  # Terraria server setup
│           └── templates/
│               ├── terraria_serverconfig.j2      # Server configuration file
│               ├── terraria_systemd_service.j2   # Systemd unit file
│               └── terraria_maintenance_script.j2 # Backup script
├── terraform/
│   ├── main.tf           # DigitalOcean resources and Ansible integration
│   ├── variables.tf      # Terraform variable definitions
│   ├── outputs.tf        # Output values (IP addresses, etc.)
│   └── terraform.tfvars  # Sensitive values (DO NOT COMMIT)
└── CLAUDE.md
```

## Key Differences from Palworld Project

| Aspect | Terraria | Palworld |
|--------|----------|----------|
| Installation | Direct download from terraria.org | SteamCMD (App ID: 2394010) |
| Default Port | 7777/TCP | 8211/UDP |
| Server Binary | `TerrariaServer` | `PalServer.sh` |
| Config File | `serverconfig.txt` | `PalWorldSettings.ini` |
| World Storage | `~/.local/share/Terraria/Worlds` | `~/.steam/.../PalServer/Pal/Saved` |
| Resource Needs | ~512MB-2GB RAM | ~8GB RAM |

## Key Configuration Files

### Ansible Defaults (`ansible/roles/terraria/defaults/main.yml`)
- **Firewall ports**: `ufw_terraria_server.port` (default: 7777/TCP)
- **Server version**: `terraria_server_version` (update for new releases)
- **Systemd service**: Restart policy, memory limits
- **Game settings**: All `terraria_server_config` options for serverconfig.txt

### Terraform Variables (`terraform/variables.tf`)
- **DigitalOcean**: Droplet size (s-2vcpu-2gb is sufficient), region, image
- **Ansible integration**: SSH user, key path, Python interpreter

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
systemctl start terraria.service

# Stop server
systemctl stop terraria.service

# Check status
systemctl status terraria.service

# View logs
journalctl -u terraria.service -f
```

## Server Configuration Options

Key `terraria_server_config` settings:
- `autocreate`: World size (1=small, 2=medium, 3=large)
- `difficulty`: 0=classic, 1=expert, 2=master, 3=journey
- `maxplayers`: Maximum concurrent players
- `password`: Server password (empty = public)
- `secure`: Cheat protection (1=enabled)

## Important Notes

- Terraria server requires `TERM=xterm` environment variable (set in systemd unit)
- World backups stored in `{{ terraria_user_home }}/terraria_backups/`
- Download URL pattern: `https://terraria.org/api/download/pc-dedicated-server/terraria-server-{VERSION}.zip`
- Check terraria.org for latest server version number

## Dependencies

- Ansible collections: `cloud.terraform`, `community.general` (for UFW)
- Python library: `passlib` (for password hashing)
- Terraform providers: `digitalocean/digitalocean`, `ansible/ansible`, `hashicorp/time`
