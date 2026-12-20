import "reflect-metadata";
import { IS_ADMIN_ONLY_KEY } from "../../infrastructure/auth/admin-only.decorator";
import { BackupController } from "./backup.controller";
import type { BackupService } from "./backup.service";

describe("BackupController", () => {
  it("runs a snapshot that never prunes, and says when it was skipped", async () => {
    const createSnapshot = jest
      .fn()
      .mockResolvedValueOnce({ paths: ["/backups/a"], sizeBytes: 1 })
      .mockResolvedValueOnce(null);
    const controller = new BackupController({ createSnapshot } as unknown as BackupService);
    expect(await controller.run()).toEqual({ paths: ["/backups/a"], sizeBytes: 1 });
    expect(createSnapshot).toHaveBeenCalledWith({ prune: false });
    expect(await controller.run()).toEqual({ skipped: true });
  });

  it("is for admins only", () => {
    expect(Reflect.getMetadata(IS_ADMIN_ONLY_KEY, BackupController.prototype.run)).toBe(true);
  });
});
