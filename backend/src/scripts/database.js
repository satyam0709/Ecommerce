import { spawnSync } from "node:child_process";
import path from "node:path";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
const mode = process.argv[2] ?? "backup";
const dbPath = process.argv[3] ?? path.resolve(process.cwd(), "backups", "loomline");
const uri = env.MONGODB_URI || "mongodb://127.0.0.1:27017/loomline";
const command = mode === "restore" ? "mongorestore" : "mongodump";
const args =
  mode === "restore" ? [`--uri=${uri}`, "--drop", dbPath] : [`--uri=${uri}`, `--out=${dbPath}`];
const result = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
if (result.error) {
  logger.error(
    `Unable to run ${command}. Install the MongoDB Database Tools and ensure ${command} is on PATH.`,
  );
  process.exit(1);
}
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
logger.info(`${mode === "restore" ? "Restore" : "Backup"} completed: ${dbPath}`);
