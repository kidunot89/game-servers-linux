import { execSync } from "child_process";
import { readFileSync, mkdirSync, existsSync } from "fs";
import { load as parseYaml } from "js-yaml";
import { join } from "path";

interface HostConfig {
  ansible_host: string;
  ansible_user: string;
  ansible_ssh_private_key_file: string;
}

interface GameSaveConfig {
  name: string;
  displayName: string;
  remotePath: string;
  // Pattern to find save files (for ls command)
  pattern: string;
}

const GAMES: GameSaveConfig[] = [
  {
    name: "factorio-coop",
    displayName: "Factorio Co-op",
    remotePath: "/opt/factorio/saves",
    pattern: "MadMadWorld.zip",
  },
  {
    name: "factorio-pvp",
    displayName: "Factorio PvP",
    remotePath: "/opt/factorio/saves",
    pattern: "MadMadWorld-PVP.zip",
  },
  {
    name: "terraria",
    displayName: "Terraria",
    remotePath: "/home/terraria/.local/share/Terraria/Worlds",
    pattern: "*.wld",
  },
  {
    name: "palworld",
    displayName: "Palworld",
    remotePath: "/home/steam/.steam/steam/steamapps/common/PalServer/Pal/Saved/SaveGames",
    pattern: "*",
  },
];

const hostPath = join(__dirname, "..", "host.yml");
const backupsDir = join(__dirname, "..", "backups");

// Load host configuration
if (!existsSync(hostPath)) {
  console.error("host.yml not found. Copy host.dist.yml to host.yml and configure it.");
  process.exit(1);
}

const hostConfig = parseYaml(readFileSync(hostPath, "utf-8")) as HostConfig;
const sshKey = hostConfig.ansible_ssh_private_key_file;
const sshHost = `${hostConfig.ansible_user}@${hostConfig.ansible_host}`;
const sshCmd = `ssh -i "${sshKey}" -o StrictHostKeyChecking=no`;

// Create backups directory
if (!existsSync(backupsDir)) {
  mkdirSync(backupsDir, { recursive: true });
}

// Create timestamped backup folder
const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const backupPath = join(backupsDir, timestamp);
mkdirSync(backupPath, { recursive: true });

console.log(`\nBacking up saves to ${backupPath}\n`);

for (const game of GAMES) {
  console.log(`[${game.displayName}]`);

  const gameBackupPath = join(backupPath, game.name);
  mkdirSync(gameBackupPath, { recursive: true });

  try {
    // Check if remote path exists
    const checkCmd = `${sshCmd} ${sshHost} "test -d '${game.remotePath}' && echo exists || echo missing"`;
    const pathExists = execSync(checkCmd, { encoding: "utf-8" }).trim();

    if (pathExists === "missing") {
      console.log(`  Skipped: ${game.remotePath} not found\n`);
      continue;
    }

    // Find the latest save file(s)
    let latestFile: string;

    if (game.pattern === "*") {
      // For directories like Palworld SaveGames, copy the whole thing
      const scpCmd = `scp -i "${sshKey}" -o StrictHostKeyChecking=no -r ${sshHost}:"${game.remotePath}/"* "${gameBackupPath}/" 2>/dev/null || true`;
      execSync(scpCmd, { stdio: "pipe" });
      console.log(`  Copied: ${game.remotePath}/*`);
    } else if (game.pattern.includes("*")) {
      // For wildcard patterns, find the most recently modified file
      const findLatestCmd = `${sshCmd} ${sshHost} "ls -t ${game.remotePath}/${game.pattern} 2>/dev/null | head -1"`;
      latestFile = execSync(findLatestCmd, { encoding: "utf-8" }).trim();

      if (!latestFile) {
        console.log(`  Skipped: No files matching ${game.pattern}\n`);
        continue;
      }

      const scpCmd = `scp -i "${sshKey}" -o StrictHostKeyChecking=no ${sshHost}:"${latestFile}" "${gameBackupPath}/"`;
      execSync(scpCmd, { stdio: "pipe" });
      console.log(`  Copied: ${latestFile}`);
    } else {
      // For specific files
      const fullPath = `${game.remotePath}/${game.pattern}`;
      const checkFileCmd = `${sshCmd} ${sshHost} "test -f '${fullPath}' && echo exists || echo missing"`;
      const fileExists = execSync(checkFileCmd, { encoding: "utf-8" }).trim();

      if (fileExists === "missing") {
        console.log(`  Skipped: ${fullPath} not found\n`);
        continue;
      }

      const scpCmd = `scp -i "${sshKey}" -o StrictHostKeyChecking=no ${sshHost}:"${fullPath}" "${gameBackupPath}/"`;
      execSync(scpCmd, { stdio: "pipe" });
      console.log(`  Copied: ${fullPath}`);
    }

    // List what was backed up
    const files = execSync(`ls -lh "${gameBackupPath}" 2>/dev/null || echo "  (empty)"`, { encoding: "utf-8" });
    console.log(`  Files:\n${files.split("\n").map(l => `    ${l}`).join("\n")}\n`);

  } catch (error) {
    console.log(`  Error: ${(error as Error).message}\n`);
  }
}

console.log(`\nBackup complete: ${backupPath}\n`);
