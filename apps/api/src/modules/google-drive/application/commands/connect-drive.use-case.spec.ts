import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { ConnectDriveUseCase } from "./connect-drive.use-case";
import { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";
import { GoogleGrantError } from "../../domain/services/google-drive.gateway.interface";

const now = new Date("2026-10-29T12:00:00.000Z");
const userId = "user-1";
const input = { code: "code-1", state: "state-1" };

const connection = (googleEmail: string, folderId: string | null) =>
  new DriveConnectionEntity({
    id: "c1",
    userId,
    googleEmail,
    folderId,
    autoSync: true,
    locale: "en",
    status: "ACTIVE",
    lastSyncedAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
  });

describe("ConnectDriveUseCase", () => {
  let connections: Record<"findByUserId" | "findRefreshToken" | "delete" | "save", jest.Mock>;
  let monthSheets: Record<"countByConnectionId", jest.Mock>;
  let gateway: Record<"isConfigured" | "exchangeCode" | "revoke", jest.Mock>;
  let secrets: Record<"isConfigured" | "verifyState", jest.Mock>;
  let useCase: ConnectDriveUseCase;

  beforeEach(() => {
    connections = {
      findByUserId: jest.fn().mockResolvedValue(null),
      findRefreshToken: jest.fn().mockResolvedValue("old-rt"),
      delete: jest.fn().mockResolvedValue(undefined),
      save: jest.fn(async (data) => connection(data.googleEmail, data.folderId)),
    };
    monthSheets = { countByConnectionId: jest.fn().mockResolvedValue(4) };
    gateway = {
      isConfigured: jest.fn().mockReturnValue(true),
      exchangeCode: jest.fn().mockResolvedValue({ refreshToken: "new-rt", email: "sam@gmail.com" }),
      revoke: jest.fn(),
    };
    secrets = {
      isConfigured: jest.fn().mockReturnValue(true),
      verifyState: jest.fn().mockReturnValue(true),
    };
    const uow = { run: jest.fn((work) => work()) };
    useCase = new ConnectDriveUseCase(
      connections as any,
      monthSheets as any,
      gateway as any,
      uow,
      secrets as any,
    );
  });

  it("answers 503 without the encryption key", async () => {
    secrets.isConfigured.mockReturnValue(false);
    await expect(useCase.execute(userId, input, "en", now)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it("rejects a state that is not this user’s before calling Google", async () => {
    secrets.verifyState.mockReturnValue(false);

    await expect(useCase.execute(userId, input, "en", now)).rejects.toThrow(BadRequestException);

    expect(secrets.verifyState).toHaveBeenCalledWith("state-1", userId, now);
    expect(gateway.exchangeCode).not.toHaveBeenCalled();
  });

  it("turns a refused grant into a 400 and lets other errors through", async () => {
    gateway.exchangeCode.mockRejectedValueOnce(
      new GoogleGrantError("The Google Drive permission was not granted"),
    );
    await expect(useCase.execute(userId, input, "en", now)).rejects.toThrow(
      "The Google Drive permission was not granted",
    );

    gateway.exchangeCode.mockRejectedValueOnce(new Error("network"));
    await expect(useCase.execute(userId, input, "en", now)).rejects.toThrow("network");
    expect(connections.save).not.toHaveBeenCalled();
  });

  it("stores a first connection with no folder", async () => {
    const status = await useCase.execute(userId, input, "pt-BR", now);

    expect(connections.save).toHaveBeenCalledWith({
      userId,
      googleEmail: "sam@gmail.com",
      refreshToken: "new-rt",
      locale: "pt-BR",
      folderId: null,
    });
    expect(connections.delete).not.toHaveBeenCalled();
    expect(gateway.revoke).not.toHaveBeenCalled();
    expect(status).toMatchObject({
      available: true,
      connected: true,
      googleEmail: "sam@gmail.com",
      syncedMonths: 0,
    });
  });

  it("keeps the folder and sheets when the same account connects again, without revoking", async () => {
    connections.findByUserId.mockResolvedValue(connection("sam@gmail.com", "folder-1"));

    const status = await useCase.execute(userId, input, "en", now);

    expect(connections.save).toHaveBeenCalledWith(
      expect.objectContaining({ folderId: "folder-1", refreshToken: "new-rt" }),
    );
    expect(connections.delete).not.toHaveBeenCalled();
    expect(connections.findRefreshToken).not.toHaveBeenCalled();
    expect(gateway.revoke).not.toHaveBeenCalled();
    expect(monthSheets.countByConnectionId).toHaveBeenCalledWith("c1");
    expect(status.syncedMonths).toBe(4);
  });

  it("starts a new connection for another Google account and gives the old grant back", async () => {
    connections.findByUserId.mockResolvedValue(connection("old@gmail.com", "folder-1"));

    const status = await useCase.execute(userId, input, "en", now);

    expect(connections.findRefreshToken).toHaveBeenCalledWith("c1");
    expect(connections.delete).toHaveBeenCalledWith(userId);
    expect(connections.delete.mock.invocationCallOrder[0]!).toBeLessThan(
      connections.save.mock.invocationCallOrder[0]!,
    );
    expect(connections.save).toHaveBeenCalledWith(
      expect.objectContaining({ googleEmail: "sam@gmail.com", folderId: null }),
    );
    expect(gateway.revoke).toHaveBeenCalledWith("old-rt");
    expect(gateway.revoke.mock.invocationCallOrder[0]!).toBeGreaterThan(
      connections.save.mock.invocationCallOrder[0]!,
    );
    expect(status.syncedMonths).toBe(0);
  });

  it("still connects another account when the old token can no longer be read", async () => {
    connections.findByUserId.mockResolvedValue(connection("old@gmail.com", "folder-1"));
    connections.findRefreshToken.mockResolvedValue(null);

    await useCase.execute(userId, input, "en", now);

    expect(connections.save).toHaveBeenCalled();
    expect(gateway.revoke).not.toHaveBeenCalled();
  });
});
