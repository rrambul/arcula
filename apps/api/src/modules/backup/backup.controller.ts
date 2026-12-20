import { Controller, ForbiddenException, Post } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CurrentUserId } from "../../infrastructure/auth/current-user.decorator";
import { BackupService } from "./backup.service";

/** Parses `BACKUP_ADMIN_USER_IDS` (comma-separated Supabase user UUIDs). */
export function parseAdminUserIds(raw: string | undefined | null): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => id.length > 0),
  );
}

@Controller("backup")
export class BackupController {
  private readonly adminUserIds: Set<string>;

  constructor(
    private readonly backup: BackupService,
    config: ConfigService,
  ) {
    this.adminUserIds = parseAdminUserIds(config.get<string>("BACKUP_ADMIN_USER_IDS"));
  }

  /**
   * Triggers a snapshot on demand (for testing / an out-of-band backup). Returns
   * only metadata — never the data itself. Requires authentication (global
   * guard) AND the caller to be listed in `BACKUP_ADMIN_USER_IDS`; with that
   * variable unset the endpoint is disabled for everyone. An on-demand run
   * never prunes, so it can only add a snapshot.
   */
  @Post("run")
  async run(@CurrentUserId() userId: string) {
    if (!this.adminUserIds.has(userId)) {
      throw new ForbiddenException("Backup trigger is restricted to administrators");
    }
    const result = await this.backup.createSnapshot({ prune: false });
    return result ?? { skipped: true };
  }
}
