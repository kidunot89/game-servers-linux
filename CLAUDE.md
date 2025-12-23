# Game Servers Linux

Monorepo for managing multiple dedicated game servers on Linux with Ansible deployment and a Preact status page.

## Directory Structure

```
.
├── servers/                  # Individual game server configurations
│   ├── palworld/
│   │   └── ansible/         # Ansible playbook, roles, inventory
│   ├── terraria/
│   │   └── ansible/
│   └── factorio/
│       └── ansible/
├── src/                      # Preact status page SPA
│   ├── app.tsx              # Main application component
│   ├── main.tsx             # Entry point
│   └── style.css            # Styling
├── scripts/
│   └── deploy.ts            # Deployment script
├── server.ts                 # Fastify API server (runs on game server)
├── servers.yml               # Server definitions (ports, services, display info)
├── host.yml                  # SSH connection details (gitignored)
├── host.dist.yml             # Example host configuration
└── package.json
```

## Setup

1. Copy `host.dist.yml` to `host.yml` and fill in your server details:
   ```yaml
   ansible_host: "192.168.0.49"
   ansible_user: "geoff"
   ansible_ssh_private_key_file: "/home/geoff/.ssh/id_rsa"
   ansible_become_password: "your_sudo_password"
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

## Deployment

Deploy all enabled servers:
```bash
npm run deploy:all
```

Deploy specific servers:
```bash
npm run deploy:palworld
npm run deploy:terraria
npm run deploy:factorio
```

The deploy script reads `servers.yml` to determine which servers are enabled and runs the appropriate Ansible playbooks with host configuration from `host.yml`.

## Status Page

The status page is a Preact SPA that displays server status in real-time.

### Development (run from local machine)
```bash
npm run dev
```
This starts both the Vite dev server (port 5173) and Fastify API (port 3000).

### Production (on game server)
```bash
npm run build
npm start
```
Serves the built SPA and API on port 3000.

## Server Configuration

### servers.yml
Defines all game servers with:
- `name`: Internal identifier
- `display_name`: Shown in UI
- `enabled`: Whether to deploy/show in status page
- `service`: systemd service name
- `ansible_dir`: Path to Ansible playbook directory
- `port`, `protocol`: Connection details
- `icon`: Emoji for UI
- `instructions`: How to connect (shown in expandable section)

### Individual Server Inventory Files
Located at `servers/{name}/ansible/inventory.yml`. Contains server-specific variables (e.g., world settings, max players). Host connection details are loaded from `host.yml` via the deploy script.

## Game Servers

### Palworld
- Port: 8211/UDP
- Service: `palworld.service`

### Terraria
- Port: 7777/TCP
- Service: `terraria.service`
- Config variables in inventory.yml: `terraria_autocreate`, `terraria_difficulty`, `terraria_worldname`, `terraria_maxplayers`

### Factorio (Multi-instance)
- Co-op: Port 34197/UDP, Service: `factorio-coop.service`
- PvP: Port 34198/UDP, Service: `factorio-pvp.service`
- Instances configured in inventory.yml under `factorio_instances`

## Ansible

Each server has a standard Ansible structure:
- `playbook.yml`: Main playbook
- `inventory.yml`: Host and server-specific variables
- `roles/{game}/`: Role with tasks, handlers, templates, defaults, files

Common tasks include:
- Creating service user
- Downloading/installing game server
- Configuring via Jinja2 templates (.j2 files)
- Setting up systemd service
- Configuring firewall (UFW)
