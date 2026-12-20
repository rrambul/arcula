import "reflect-metadata";
import { ForbiddenException } from "@nestjs/common";
import { BackupController, parseAdminUserIds } from "./backup.controller";
import { IS_PUBLIC_KEY } from "../../infrastructure/auth/public.decorator";

const ADMIN = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function makeController(adminIds: string | undefined, createSnapshot: jest.Mock) {
  const config = {
    get: jest.fn((key: string) => (key === "BACKUP_ADMIN_USER_IDS" ? adminIds : undefined)),
  };
  return new BackupController({ createSnapshot } as any, config as any);
}

describe("BackupController", () => {
  it("is never marked @Public() — the endpoint must stay behind the auth guard", () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, BackupController)).toBeUndefined();
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, BackupController.prototype.run)).toBeUndefined();
  });

  it("run() returns the snapshot result for an admin and never prunes", async () => {
    const result = {
      path: "snapshots/x.json.gz",
      sizeBytes: 10,
      encrypted: false,
      tableCounts: {},
    };
    const createSnapshot = jest.fn().mockResolvedValue(result);
    const controller = makeController(ADMIN, createSnapshot);

    expect(await controller.run(ADMIN)).toEqual(result);
    expect(createSnapshot).toHaveBeenCalledWith({ prune: false });
  });

  it("run() reports skipped when no snapshot was made", async () => {
    const controller = makeController(ADMIN, jest.fn().mockResolvedValue(null));
    expect(await controller.run(ADMIN)).toEqual({ skipped: true });
  });

  it("run() rejects a user who is not an admin with 403", async () => {
    const createSnapshot = jest.fn();
    const controller = makeController(`${ADMIN}, ${OTHER}`, createSnapshot);

    await expect(controller.run("33333333-3333-4333-8333-333333333333")).rejects.toThrow(
      ForbiddenException,
    );
    expect(createSnapshot).not.toHaveBeenCalled();
    // Both listed ids are accepted (whitespace around commas is tolerated).
    createSnapshot.mockResolvedValue(null);
    await expect(controller.run(OTHER)).resolves.toEqual({ skipped: true });
  });

  it("run() is disabled for everyone when BACKUP_ADMIN_USER_IDS is unset or empty", async () => {
    for (const value of [undefined, "", " , "]) {
      const createSnapshot = jest.fn();
      const controller = makeController(value, createSnapshot);
      await expect(controller.run(ADMIN)).rejects.toThrow(ForbiddenException);
      expect(createSnapshot).not.toHaveBeenCalled();
    }
  });
});

describe("parseAdminUserIds", () => {
  it("splits on commas, trims, and drops empties", () => {
    expect([...parseAdminUserIds(` ${ADMIN} ,${OTHER},, `)]).toEqual([ADMIN, OTHER]);
    expect(parseAdminUserIds(undefined).size).toBe(0);
    expect(parseAdminUserIds(null).size).toBe(0);
    expect(parseAdminUserIds("").size).toBe(0);
  });
});
