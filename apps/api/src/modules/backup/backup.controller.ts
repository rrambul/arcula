import { Controller, Post } from "@nestjs/common";
import { AdminOnly } from "../../infrastructure/auth/admin-only.decorator";
import { BackupService } from "./backup.service";

@Controller("backup")
export class BackupController {
  constructor(private readonly backup: BackupService) {}

  /**
   * Writes a snapshot now (to test the setup, or before an upgrade). Returns
   * only metadata, never the data itself. Admins only. An on-demand run never
   * prunes, so it can only add a snapshot.
   */
  @AdminOnly()
  @Post("run")
  async run() {
    const result = await this.backup.createSnapshot({ prune: false });
    return result ?? { skipped: true };
  }
}
