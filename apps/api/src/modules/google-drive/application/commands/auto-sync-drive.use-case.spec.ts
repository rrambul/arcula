import { ConflictException } from "@nestjs/common";
import { AutoSyncDriveUseCase } from "./auto-sync-drive.use-case";

describe("AutoSyncDriveUseCase", () => {
  const now = new Date("2026-10-29T12:00:00.000Z");
  let connections: { findAutoSyncUserIds: jest.Mock };
  let gateway: { isConfigured: jest.Mock };
  let secrets: { isConfigured: jest.Mock };
  let syncDrive: { execute: jest.Mock };
  let useCase: AutoSyncDriveUseCase;

  beforeEach(() => {
    connections = {
      findAutoSyncUserIds: jest.fn().mockResolvedValue(["user-1", "user-2", "user-3"]),
    };
    gateway = { isConfigured: jest.fn().mockReturnValue(true) };
    secrets = { isConfigured: jest.fn().mockReturnValue(true) };
    syncDrive = { execute: jest.fn().mockResolvedValue({ synced: 1, remaining: 0 }) };
    useCase = new AutoSyncDriveUseCase(
      connections as any,
      gateway as any,
      secrets as any,
      syncDrive as any,
    );
  });

  it("does nothing when Drive sync is not configured", async () => {
    gateway.isConfigured.mockReturnValue(false);
    await expect(useCase.execute(() => now)).resolves.toBe(0);
    expect(connections.findAutoSyncUserIds).not.toHaveBeenCalled();
  });

  it("syncs every auto-sync user, one after another, and one failure does not stop the rest", async () => {
    syncDrive.execute
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new ConflictException("busy"));

    await expect(useCase.execute(() => now)).resolves.toBe(2);

    expect(syncDrive.execute.mock.calls).toEqual([
      ["user-1", now],
      ["user-2", now],
      ["user-3", now],
    ]);
  });

  it("never overlaps two cron runs and survives a failed one", async () => {
    let finish: () => void = () => undefined;
    connections.findAutoSyncUserIds.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve([]);
      }),
    );

    const first = useCase.handleCron();
    await useCase.handleCron();
    expect(connections.findAutoSyncUserIds).toHaveBeenCalledTimes(1);
    finish();
    await first;

    connections.findAutoSyncUserIds.mockRejectedValueOnce(new Error("db down"));
    await expect(useCase.handleCron()).resolves.toBeUndefined();
    await useCase.handleCron();
    expect(connections.findAutoSyncUserIds).toHaveBeenCalledTimes(3);
  });
});
