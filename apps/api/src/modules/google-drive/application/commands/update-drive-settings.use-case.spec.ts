import { NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { UpdateDriveSettingsUseCase } from "./update-drive-settings.use-case";
import { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";

describe("UpdateDriveSettingsUseCase", () => {
  const now = new Date("2026-10-29T12:00:00.000Z");
  const entity = new DriveConnectionEntity({
    id: "c1",
    userId: "user-1",
    googleEmail: "sam@gmail.com",
    folderId: "f1",
    autoSync: false,
    locale: "en",
    status: "ACTIVE",
    lastSyncedAt: now,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  });
  let connections: Record<"findByUserId" | "update", jest.Mock>;
  let gateway: { isConfigured: jest.Mock };
  let useCase: UpdateDriveSettingsUseCase;

  beforeEach(() => {
    connections = {
      findByUserId: jest.fn().mockResolvedValue(entity),
      update: jest.fn().mockResolvedValue(entity),
    };
    const monthSheets = { countByConnectionId: jest.fn().mockResolvedValue(2) };
    gateway = { isConfigured: jest.fn().mockReturnValue(true) };
    const secrets = { isConfigured: jest.fn().mockReturnValue(true) };
    useCase = new UpdateDriveSettingsUseCase(
      connections as any,
      monthSheets as any,
      gateway as any,
      secrets as any,
    );
  });

  it("turns automatic sync off and returns the new status", async () => {
    const status = await useCase.execute("user-1", { autoSync: false });

    expect(connections.update).toHaveBeenCalledWith("user-1", { autoSync: false });
    expect(status).toMatchObject({
      connected: true,
      autoSync: false,
      syncedMonths: 2,
      lastSyncedAt: now.toISOString(),
      folderUrl: "https://drive.google.com/drive/folders/f1",
    });
  });

  it("answers 503, without reading the token, when the server is not configured", async () => {
    gateway.isConfigured.mockReturnValue(false);
    await expect(useCase.execute("user-1", { autoSync: true })).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(connections.findByUserId).not.toHaveBeenCalled();
  });

  it("answers 404 when nothing is connected", async () => {
    connections.findByUserId.mockResolvedValue(null);
    await expect(useCase.execute("user-1", { autoSync: true })).rejects.toThrow(NotFoundException);
    expect(connections.update).not.toHaveBeenCalled();
  });
});
