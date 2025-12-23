import { useState, useEffect } from 'preact/hooks';

interface ServerStatus {
  name: string;
  displayName: string;
  icon: string;
  port: number;
  protocol: string;
  instructions: string[];
  status: 'online' | 'offline' | 'unknown';
  error?: string;
}

interface StatusResponse {
  host: string;
  ip: string;
  timestamp: string;
  servers: ServerStatus[];
}

export function App() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/status');
      if (!res.ok) throw new Error('Failed to fetch status');
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    // Refresh every 30 seconds
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div class="container">
      <header>
        <h1>Honey Mart Servers</h1>
        {data && (
          <p class="meta">
            Host: {data.host} • Last updated: {new Date(data.timestamp).toLocaleTimeString()}
            <button class="refresh-btn" onClick={fetchStatus} disabled={loading}>
              {loading ? '⟳' : '↻'} Refresh
            </button>
          </p>
        )}
      </header>

      <main>
        {loading && !data && <div class="loading">Loading...</div>}
        {error && <div class="error">Error: {error}</div>}

        {data && (
          <div class="server-grid">
            {data.servers.map((server) => (
              <ServerCard key={server.name} server={server} host={data.host} ip={data.ip} />
            ))}
          </div>
        )}
      </main>

      <footer>
        <p>Auto-refreshes every 30 seconds</p>
      </footer>
    </div>
  );
}

function ServerCard({ server, host, ip }: { server: ServerStatus; host: string; ip: string }) {
  const [expanded, setExpanded] = useState(false);

  const statusClass = {
    online: 'status-online',
    offline: 'status-offline',
    unknown: 'status-unknown'
  }[server.status];

  const address = `${host}:${server.port}`;

  // Steam App IDs and connection parameters for supported games
  const steamGames: Record<string, { appId: number; param: string }> = {
    'factorio-coop': { appId: 427520, param: `--mp-connect ${ip}:${server.port}` },
    'factorio-pvp': { appId: 427520, param: `--mp-connect ${ip}:${server.port}` },
  };
  const game = steamGames[server.name];
  // Use IP for Steam connect URL (required for Steam protocol)
  const steamConnectUrl = game ? `steam://run/${game.appId}//${encodeURIComponent(game.param)}` : null;
  const supportsSteamConnect = !!steamConnectUrl;

  return (
    <div class="server-card">
      <div class="server-header">
        <div class="server-title">
          <span class="server-icon">{server.icon}</span>
          <h2>{server.displayName}</h2>
        </div>
        <span class={`status-badge ${statusClass}`}>
          {server.status.charAt(0).toUpperCase() + server.status.slice(1)}
        </span>
      </div>

      <div class="server-info">
        <p><strong>Host:</strong> <code>{host}</code></p>
        <p><strong>Port:</strong> <code>{server.port}</code> ({server.protocol})</p>
      </div>

      {supportsSteamConnect && (
        <a href={steamConnectUrl} class="steam-connect-btn">
          Join via Steam
        </a>
      )}

      <details class="connection-details" open={expanded} onToggle={(e) => setExpanded((e.target as HTMLDetailsElement).open)}>
        <summary>Connection Instructions</summary>
        <div class="instructions">
          <ol>
            {server.instructions.map((instruction, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: instruction.replace(`{address}`, `<code>${address}</code>`) }} />
            ))}
          </ol>
        </div>
      </details>
    </div>
  );
}
