import { spawn } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { load } from 'js-yaml';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const hostYmlPath = join(rootDir, 'host.yml');
const statusAppDir = join(rootDir, 'status-app');

// Check that host.yml exists
if (!existsSync(hostYmlPath)) {
  console.error('Error: host.yml not found. Copy host.dist.yml to host.yml and configure it.');
  process.exit(1);
}

interface ServerConfig {
  name: string;
  display_name: string;
  enabled: boolean;
  service: string;
  ansible_dir: string;
}

interface Config {
  servers: ServerConfig[];
}

// Parse CLI args
const args = process.argv.slice(2);
const deployAll = args.includes('--all');
const statusOnly = args.includes('--status-only');
const serverFlags = args
  .map((arg, i) => (arg === '--server' ? args[i + 1] : null))
  .filter(Boolean) as string[];

// Load config
const configPath = join(rootDir, 'servers.yml');
const config = load(readFileSync(configPath, 'utf8')) as Config;

// Determine which servers to deploy
let serversToDeploy: ServerConfig[] = [];

if (statusOnly) {
  // Skip game servers, only deploy status app
} else if (deployAll) {
  serversToDeploy = config.servers.filter(s => s.enabled);
} else if (serverFlags.length > 0) {
  serversToDeploy = config.servers.filter(s => serverFlags.includes(s.name) && s.enabled);
} else {
  console.error('Usage: deploy.ts --all | --status-only | --server <name> [--server <name> ...]');
  process.exit(1);
}

if (serversToDeploy.length === 0 && !statusOnly) {
  console.error('No servers to deploy');
  process.exit(1);
}

// Group by ansible_dir to avoid running same playbook multiple times
const uniqueDirs = [...new Set(serversToDeploy.map(s => s.ansible_dir))];

if (serversToDeploy.length > 0) {
  console.log(`\n🚀 Deploying ${serversToDeploy.map(s => s.display_name).join(', ')}\n`);
} else if (statusOnly) {
  console.log('\n🚀 Deploying status app only\n');
}

async function runCommand(cmd: string, args: string[], cwd: string, description: string): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log(`📁 ${description}`);

    const proc = spawn(cmd, args, {
      cwd,
      stdio: 'inherit'
    });

    proc.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ ${description} completed successfully\n`);
        resolve();
      } else {
        reject(new Error(`${description} failed with exit code ${code}`));
      }
    });

    proc.on('error', reject);
  });
}

async function runPlaybook(ansibleDir: string): Promise<void> {
  const fullPath = join(rootDir, ansibleDir);
  await runCommand('ansible-playbook', [
    '-i', 'inventory.yml',
    '-e', `@${hostYmlPath}`,
    'playbook.yml'
  ], fullPath, `Running playbook in ${ansibleDir}`);
}

async function buildStatusApp(): Promise<void> {
  console.log('\n📦 Building status app...\n');
  await runCommand('npm', ['run', 'build'], statusAppDir, 'Building status app');
}

async function deployStatusApp(): Promise<void> {
  console.log('\n🌐 Deploying status app...\n');
  const ansibleDir = join(statusAppDir, 'ansible');
  await runCommand('ansible-playbook', [
    '-i', 'inventory.yml',
    '-e', `@${hostYmlPath}`,
    'playbook.yml'
  ], ansibleDir, 'Deploying status app');
}

async function main() {
  try {
    // Deploy game servers
    for (const dir of uniqueDirs) {
      await runPlaybook(dir);
    }

    // Always build and deploy status app
    await buildStatusApp();
    await deployStatusApp();

    console.log('🎉 All deployments completed!');
  } catch (err) {
    console.error(`❌ Failed: ${err}`);
    process.exit(1);
  }
}

main();
