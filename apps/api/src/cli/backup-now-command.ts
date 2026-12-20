import { NestFactory } from "@nestjs/core";
import { BackupService } from "../modules/backup/backup.service";
import { BackupNowCliModule } from "./backup-now.module";
import type { CliOutput } from "./restore-backup-command";

/** Writes a snapshot to every backup target now. The command line entry is backup-now.ts. */
export async function backupNow(out: CliOutput): Promise<number> {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment -- Nest declares its options bag as a class but takes a plain object
  const app = await NestFactory.createApplicationContext(BackupNowCliModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const result = await app.get(BackupService).createSnapshot({ prune: false });
    if (!result) {
      out.error(
        "No snapshot written: set BACKUP_DIR or BACKUP_S3_* (compose.yml sets BACKUP_DIR).",
      );
      return 1;
    }
    for (const path of result.paths) out.log(`Snapshot written: ${path}`);
    out.log(`${result.sizeBytes} bytes, ${result.encrypted ? "encrypted" : "NOT encrypted"}.`);
    return 0;
  } finally {
    await app.close();
  }
}
