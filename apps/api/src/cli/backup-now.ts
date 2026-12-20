import { backupNow } from "./backup-now-command";

/**
 * Writes a backup now. Run it inside the API container:
 *
 *   docker compose exec api node dist/cli/backup-now.js
 */
backupNow(console).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
