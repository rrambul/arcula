import { GetDriveStatusUseCase } from "./get-drive-status.use-case";
import { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";

describe("GetDriveStatusUseCase", () => {
  const now = new Date("2026-10-29T12:00:00.000Z");
  let connections: { findByUserId: jest.Mock };
  let monthSheets: { countByConnectionId: jest.Mock };
  let gateway: { isConfigured: jest.Mock };
  let secrets: { isConfigured: jest.Mock };
  let useCase: GetDriveStatusUseCase;

  beforeEach(() => {
    connections = { findByUserId: jest.fn().mockResolvedValue(null) };
    monthSheets = { countByConnectionId: jest.fn().mockResolvedValue(3) };
    gateway = { isConfigured: jest.fn().mockReturnValue(true) };
    secrets = { isConfigured: jest.fn().mockReturnValue(true) };
    useCase = new GetDriveStatusUseCase(
      connections as any,
      monthSheets as any,
      gateway as any,
      secrets as any,
    );
  });

  it("reports unavailable without touching the database when the server is not configured", async () => {
    secrets.isConfigured.mockReturnValue(false);

    await expect(useCase.execute("user-1")).resolves.toEqual({
      available: false,
      connected: false,
      googleEmail: null,
      autoSync: true,
      status: null,
      lastSyncedAt: null,
      lastError: null,
      folderUrl: null,
      syncedMonths: 0,
    });
    expect(connections.findByUserId).not.toHaveBeenCalled();
  });

  it("reports not connected, with no stray month count", async () => {
    const status = await useCase.execute("user-1");
    expect(status).toMatchObject({ available: true, connected: false, syncedMonths: 0 });
  });

  it("reports the connection", async () => {
    connections.findByUserId.mockResolvedValue(
      new DriveConnectionEntity({
        id: "c1",
        userId: "user-1",
        googleEmail: "sam@gmail.com",
        folderId: null,
        autoSync: true,
        locale: "en",
        status: "REVOKED",
        lastSyncedAt: null,
        lastError: "Google refused the stored access",
        createdAt: now,
        updatedAt: now,
      }),
    );

    await expect(useCase.execute("user-1")).resolves.toEqual({
      available: true,
      connected: true,
      googleEmail: "sam@gmail.com",
      autoSync: true,
      status: "REVOKED",
      lastSyncedAt: null,
      lastError: "Google refused the stored access",
      folderUrl: null,
      syncedMonths: 3,
    });
  });
});
