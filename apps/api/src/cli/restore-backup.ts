import { restoreBackup } from "./restore-backup-command";

/**
 * Loads a backup into a new, empty install. Run it inside the API container,
 * with the snapshot in the backup volume:
 *
 *   docker compose exec api node dist/cli/restore-backup.js /backups/arcula-<stamp>.json.gz.enc
 */
restoreBackup(process.argv[2], console).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
