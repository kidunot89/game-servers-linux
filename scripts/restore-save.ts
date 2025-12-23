import { execSync } from "child_process";
import { readFileSync, existsSync, readdirSync, statSync } from "fs";
import { load as parseYaml } from "js-yaml";
import { join, basename } from "path";

interface HostConfig {
  ansible_host: string;
  ansible_user: string;
  ansible_ssh_private_key_file: string;
}

interface GameRestoreConfig {
  name: string;
  displayName: string;
  remotePath: string;
  service: string;
  // For games with specific save file names (like factorio instances)
  targetFilename?: string;
}

const GAMES: Record<string, GameRestoreConfig> = {
  "factorio-coop": {
    name: "factorio-coop",
    displayName: "Factorio Co-op",
    remotePath: "/opt/factorio/saves",
    service: "factorio-coop.service",
    targetFilename: "MadMadWorld.zip",
  },
  "factorio-pvp": {
    name: "factorio-pvp",
    displayName: "Factorio PvP",
    remotePath: "/opt/factorio/saves",
    service: "factorio-pvp.service",
    targetFilename: "MadMadWorld-PVP.zip",
  },
  terraria: {
    name: "terraria",
    displayName: "Terraria",
    remotePath: "/home/terraria/.local/share/Terraria/Worlds",
    service: "terraria.service",
  },
  palworld: {
    name: "palworld",
    displayName: "Palworld",
    remotePath: "/home/steam/.steam/steam/steamapps/common/PalServer/Pal/Saved/SaveGames",
    service: "palworld.service",
  },
};

function printUsage() {
  console.log(`
Usage: npm run restore-save -- --game <game> --name <filename>

Options:
  --game    Game to restore save for: ${Object.keys(GAMES).join(", ")}
  --name    Save file name from backups directory

Examples:
  npm run restore-save -- --game factorio-coop --name MadMadWorld.zip
  npm run restore-save -- --game terraria --name MyWorld.wld

Available backups:`);

  const backupsDir = join(__dirname, "..", "backups");
  if (existsSync(backupsDir)) {
    const timestamps = readdirSync(backupsDir)
      .filter(f => statSync(join(backupsDir, f)).isDirectory())
      .sort()
      .reverse()
      .slice(0, 5);

    for (const ts of timestamps) {
      console.log(`\n  ${ts}/`);
      const tsDir = join(backupsDir, ts);
      for (const game of readdirSync(tsDir)) {
        const gameDir = join(tsDir, game);
        if (statSync(gameDir).isDirectory()) {
          const files = readdirSync(gameDir);
          if (files.length > 0) {
            console.log(`    ${game}/`);
            files.slice(0, 5).forEach(f => console.log(`      ${f}`));
            if (files.length > 5) console.log(`      ... and ${files.length - 5} more`);
          }
        }
      }
    }
  } else {
    console.log("  No backups found. Run 'npm run backup-saves' first.");
  }
  console.log("");
}

// Parse arguments
const args = process.argv.slice(2);
let gameName: string | undefined;
let saveFilename: string | undefined;
let backupTimestamp: string | undefined;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--game" && args[i + 1]) {
    gameName = args[++i];
  } else if (args[i] === "--name" && args[i + 1]) {
    saveFilename = args[++i];
  } else if (args[i] === "--backup" && args[i + 1]) {
    backupTimestamp = args[++i];
  }
}

if (!gameName || !saveFilename) {
  printUsage();
  process.exit(1);
}

const game = GAMES[gameName];
if (!game) {
  console.error(`Unknown game: ${gameName}`);
  console.error(`Valid games: ${Object.keys(GAMES).join(", ")}`);
  process.exit(1);
}

// Find the save file in backups
const backupsDir = join(__dirname, "..", "backups");
let saveFilePath: string | undefined;

if (backupTimestamp) {
  // Look in specific backup
  const searchPath = join(backupsDir, backupTimestamp, game.name, saveFilename);
  if (existsSync(searchPath)) {
    saveFilePath = searchPath;
  }
} else {
  // Search all backups for the file (most recent first)
  const timestamps = readdirSync(backupsDir)
    .filter(f => statSync(join(backupsDir, f)).isDirectory())
    .sort()
    .reverse();

  for (const ts of timestamps) {
    const searchPath = join(backupsDir, ts, game.name, saveFilename);
    if (existsSync(searchPath)) {
      saveFilePath = searchPath;
      console.log(`Found save in backup: ${ts}`);
      break;
    }
  }
}

if (!saveFilePath) {
  console.error(`Save file not found: ${saveFilename}`);
  console.error(`Looking for: backups/*/${game.name}/${saveFilename}`);
  process.exit(1);
}

// Load host configuration
const hostPath = join(__dirname, "..", "host.yml");
if (!existsSync(hostPath)) {
  console.error("host.yml not found. Copy host.dist.yml to host.yml and configure it.");
  process.exit(1);
}

const hostConfig = parseYaml(readFileSync(hostPath, "utf-8")) as HostConfig;
const sshKey = hostConfig.ansible_ssh_private_key_file;
const sshHost = `${hostConfig.ansible_user}@${hostConfig.ansible_host}`;
const sshCmd = `ssh -i "${sshKey}" -o StrictHostKeyChecking=no`;

console.log(`\nRestoring ${game.displayName} save: ${saveFilename}`);
console.log(`From: ${saveFilePath}`);

// Determine target filename on server
const targetFilename = game.targetFilename || basename(saveFilename);
const remotePath = `${game.remotePath}/${targetFilename}`;

console.log(`To: ${remotePath}\n`);

try {
  // Stop the service
  console.log(`Stopping ${game.service}...`);
  execSync(`${sshCmd} ${sshHost} "sudo systemctl stop ${game.service}"`, { stdio: "inherit" });

  // Copy the save file
  console.log(`Copying save file...`);
  const scpCmd = `scp -i "${sshKey}" -o StrictHostKeyChecking=no "${saveFilePath}" ${sshHost}:"${remotePath}"`;
  execSync(scpCmd, { stdio: "inherit" });

  // Fix ownership (factorio user for factorio, terraria for terraria, steam for palworld)
  let owner = "root";
  if (game.name.startsWith("factorio")) owner = "factorio";
  else if (game.name === "terraria") owner = "terraria";
  else if (game.name === "palworld") owner = "steam";

  console.log(`Setting ownership to ${owner}...`);
  execSync(`${sshCmd} ${sshHost} "sudo chown ${owner}:${owner} '${remotePath}'"`, { stdio: "inherit" });

  // Start the service
  console.log(`Starting ${game.service}...`);
  execSync(`${sshCmd} ${sshHost} "sudo systemctl start ${game.service}"`, { stdio: "inherit" });

  console.log(`\nRestore complete!\n`);

} catch (error) {
  console.error(`\nRestore failed: ${(error as Error).message}`);
  console.error(`You may need to manually start the service: sudo systemctl start ${game.service}`);
  process.exit(1);
}
