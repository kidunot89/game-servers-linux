import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFileSync } from 'fs';
import { load } from 'js-yaml';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const execAsync = promisify(exec);

const __dirname = dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV !== 'production';
const PORT = parseInt(process.env.PORT || '3000', 10);

// Cache for public IP (refresh every hour)
let cachedPublicIp: string | null = null;
let ipCacheTime = 0;
const IP_CACHE_TTL = 60 * 60 * 1000; // 1 hour

async function getPublicIp(): Promise<string> {
  const now = Date.now();
  if (cachedPublicIp && (now - ipCacheTime) < IP_CACHE_TTL) {
    return cachedPublicIp;
  }
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json() as { ip: string };
    cachedPublicIp = data.ip;
    ipCacheTime = now;
    return cachedPublicIp;
  } catch {
    return cachedPublicIp || 'unknown';
  }
}

// Types
interface ServerConfig {
  name: string;
  display_name: string;
  enabled: boolean;
  service: string;
  ansible_dir: string;
  port: number;
  protocol: string;
  icon: string;
  instructions: string[];
}

interface Config {
  servers: ServerConfig[];
}

interface ServiceStatus {
  status: 'online' | 'offline' | 'unknown';
  raw?: string;
  error?: string;
}

interface ServerStatus extends ServiceStatus {
  name: string;
  displayName: string;
  icon: string;
  port: number;
  protocol: string;
  instructions: string[];
}

// Load servers config
const configPath = join(__dirname, 'servers.yml');
const config = load(readFileSync(configPath, 'utf8')) as Config;

const fastify = Fastify({ logger: true });

// Enable CORS for development
await fastify.register(cors, {
  origin: isDev ? 'http://localhost:5173' : true
});

// Serve static files in production
if (!isDev) {
  await fastify.register(fastifyStatic, {
    root: __dirname,
    prefix: '/'
  });
}

// Check service status locally via systemctl
async function checkServiceStatus(service: string): Promise<ServiceStatus> {
  try {
    const { stdout } = await execAsync(`systemctl is-active ${service}`);
    const status = stdout.trim();
    return {
      status: status === 'active' ? 'online' : 'offline',
      raw: status
    };
  } catch (err: any) {
    // systemctl returns non-zero for inactive services
    const output = err.stdout?.trim() || '';
    if (output === 'inactive' || output === 'failed') {
      return { status: 'offline', raw: output };
    }
    return { status: 'unknown', error: err.message };
  }
}

// API endpoint to get all server statuses
fastify.get('/api/status', async (request) => {
  const enabledServers = config.servers.filter(s => s.enabled);

  const statuses: ServerStatus[] = await Promise.all(
    enabledServers.map(async (server): Promise<ServerStatus> => {
      const result = await checkServiceStatus(server.service);
      return {
        name: server.name,
        displayName: server.display_name,
        icon: server.icon,
        port: server.port,
        protocol: server.protocol,
        instructions: server.instructions,
        ...result
      };
    })
  );

  // Get host from request header, strip port if present
  const host = (request.headers.host || request.hostname).split(':')[0];
  const ip = await getPublicIp();

  return {
    host,
    ip,
    timestamp: new Date().toISOString(),
    servers: statuses
  };
});

// Health check
fastify.get('/api/health', async () => {
  return { status: 'ok' };
});

// Start server
const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    console.log(`Server running at http://localhost:${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
