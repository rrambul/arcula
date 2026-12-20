import {
  BadGatewayException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  MAX_MONTHS_PER_RUN,
  RUN_BUDGET_MS,
  SYNC_LOCK_MS,
  SyncDriveUseCase,
} from "./sync-drive.use-case";
import { DriveConnectionEntity } from "../../domain/entities/drive-connection.entity";
import { DriveMonthSheetEntity } from "../../domain/entities/drive-month-sheet.entity";
import {
  GoogleAccessRevokedError,
  GoogleFileNotFoundError,
  GoogleRateLimitError,
} from "../../domain/services/google-drive.gateway.interface";
import { addUtcMonths, toUtcMonth } from "@arcula/shared-utils";
import { monthFingerprint } from "../month-sheet";

const now = new Date("2026-10-29T12:00:00.000Z");
const userId = "user-1";

const connection = (
  overrides: Partial<ConstructorParameters<typeof DriveConnectionEntity>[0]> = {},
) =>
  new DriveConnectionEntity({
    id: "c1",
    userId,
    googleEmail: "sam@gmail.com",
    folderId: "folder-1",
    autoSync: true,
    locale: "en",
    status: "ACTIVE",
    lastSyncedAt: null,
    lastError: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });

const sheet = (month: string, spreadsheetId: string, fingerprint: string) =>
  new DriveMonthSheetEntity({
    id: `m-${month}`,
    userId,
    connectionId: "c1",
    month,
    spreadsheetId,
    fingerprint,
    syncedAt: now,
  });

const source = (month: string) => ({
  month,
  count: 1,
  total: "10.00",
  latestUpdate: new Date("2026-10-01T00:00:00.000Z"),
  names: "names-hash",
});

describe("SyncDriveUseCase", () => {
  let connections: Record<
    "findByUserId" | "findRefreshToken" | "claimSync" | "releaseSync" | "record",
    jest.Mock
  >;
  let monthSheets: Record<"findAllByConnectionId" | "save" | "deleteAllByConnectionId", jest.Mock>;
  let dao: Record<"getMonthFingerprints" | "getMonthRows", jest.Mock>;
  let gateway: Record<
    | "isConfigured"
    | "getAccessToken"
    | "ensureFolder"
    | "createSpreadsheet"
    | "listTrashedSpreadsheets"
    | "writeSheet",
    jest.Mock
  >;
  let secrets: { isConfigured: jest.Mock };
  let useCase: SyncDriveUseCase;

  beforeEach(() => {
    connections = {
      findByUserId: jest.fn().mockResolvedValue(connection()),
      findRefreshToken: jest.fn().mockResolvedValue("rt"),
      claimSync: jest.fn().mockResolvedValue(true),
      releaseSync: jest.fn().mockResolvedValue(undefined),
      record: jest.fn().mockResolvedValue(undefined),
    };
    monthSheets = {
      findAllByConnectionId: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockResolvedValue(undefined),
      deleteAllByConnectionId: jest.fn().mockResolvedValue(undefined),
    };
    dao = {
      getMonthFingerprints: jest.fn().mockResolvedValue([source("2026-10")]),
      getMonthRows: jest.fn().mockResolvedValue([]),
    };
    gateway = {
      isConfigured: jest.fn().mockReturnValue(true),
      getAccessToken: jest.fn().mockResolvedValue("at"),
      ensureFolder: jest.fn().mockResolvedValue("folder-1"),
      createSpreadsheet: jest.fn().mockResolvedValue("new-sheet"),
      listTrashedSpreadsheets: jest.fn().mockResolvedValue(new Set()),
      writeSheet: jest.fn().mockResolvedValue(undefined),
    };
    secrets = { isConfigured: jest.fn().mockReturnValue(true) };
    useCase = new SyncDriveUseCase(
      connections as any,
      monthSheets as any,
      dao as any,
      gateway as any,
      secrets as any,
    );
  });

  it("answers 503 when the server has no Google client", async () => {
    gateway.isConfigured.mockReturnValue(false);
    await expect(useCase.execute(userId, now)).rejects.toThrow(ServiceUnavailableException);
  });

  it("answers 404 without a connection and 409 when access was revoked", async () => {
    connections.findByUserId.mockResolvedValueOnce(null);
    await expect(useCase.execute(userId, now)).rejects.toThrow(NotFoundException);

    connections.findByUserId.mockResolvedValueOnce(connection({ status: "REVOKED" }));
    await expect(useCase.execute(userId, now)).rejects.toThrow(ConflictException);
    expect(connections.claimSync).not.toHaveBeenCalled();
  });

  it("answers 409 when another sync holds the lock, and leaves its lock alone", async () => {
    connections.claimSync.mockResolvedValue(false);
    await expect(useCase.execute(userId, now)).rejects.toThrow("already running");
    expect(connections.claimSync).toHaveBeenCalledWith(
      userId,
      now,
      new Date(now.getTime() + SYNC_LOCK_MS),
    );
    expect(connections.releaseSync).not.toHaveBeenCalled();
  });

  it("makes a spreadsheet for a new month, saves it before writing, then saves the fingerprint", async () => {
    const result = await useCase.execute(userId, now);

    expect(result).toEqual({ synced: 1, remaining: 0 });
    expect(gateway.createSpreadsheet).toHaveBeenCalledWith("at", "Arcula – 2026-10", "folder-1");
    expect(monthSheets.save.mock.calls).toEqual([
      [
        {
          userId,
          connectionId: "c1",
          month: "2026-10",
          spreadsheetId: "new-sheet",
          fingerprint: "",
          syncedAt: now,
        },
      ],
      [
        {
          userId,
          connectionId: "c1",
          month: "2026-10",
          spreadsheetId: "new-sheet",
          fingerprint: monthFingerprint(source("2026-10"), "en"),
          syncedAt: now,
        },
      ],
    ]);
    expect(gateway.writeSheet).toHaveBeenCalledWith(
      "at",
      "new-sheet",
      expect.objectContaining({ tabTitle: "Transactions" }),
    );
    expect(connections.record).toHaveBeenLastCalledWith("c1", {
      lastSyncedAt: now,
      lastError: null,
    });
    expect(connections.releaseSync).toHaveBeenCalledWith(
      userId,
      new Date(now.getTime() + SYNC_LOCK_MS),
    );
  });

  it("takes no lock, makes no Google call and writes nothing when nothing changed", async () => {
    monthSheets.findAllByConnectionId.mockResolvedValue([
      sheet("2026-10", "s-10", monthFingerprint(source("2026-10"), "en")),
    ]);

    await expect(useCase.execute(userId, now)).resolves.toEqual({ synced: 0, remaining: 0 });

    expect(connections.claimSync).not.toHaveBeenCalled();
    expect(connections.findRefreshToken).not.toHaveBeenCalled();
    expect(gateway.getAccessToken).not.toHaveBeenCalled();
    expect(connections.record).not.toHaveBeenCalled();
  });

  it("rewrites a changed month in its existing spreadsheet", async () => {
    monthSheets.findAllByConnectionId.mockResolvedValue([sheet("2026-10", "s-10", "stale")]);

    await useCase.execute(userId, now);

    expect(gateway.createSpreadsheet).not.toHaveBeenCalled();
    expect(gateway.writeSheet).toHaveBeenCalledWith("at", "s-10", expect.anything());
    expect(monthSheets.save).toHaveBeenCalledTimes(1);
  });

  it("makes a new spreadsheet when the user deleted the old one", async () => {
    monthSheets.findAllByConnectionId.mockResolvedValue([sheet("2026-10", "s-10", "stale")]);
    gateway.writeSheet
      .mockRejectedValueOnce(new GoogleFileNotFoundError("s-10"))
      .mockResolvedValueOnce(undefined);

    await useCase.execute(userId, now);

    expect(gateway.writeSheet.mock.calls.map((call) => call[1])).toEqual(["s-10", "new-sheet"]);
    expect(monthSheets.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ spreadsheetId: "new-sheet" }),
    );
  });

  it("records the folder the first sync makes", async () => {
    connections.findByUserId.mockResolvedValue(connection({ folderId: null }));
    gateway.ensureFolder.mockResolvedValue("folder-new");

    await useCase.execute(userId, now);

    expect(gateway.ensureFolder).toHaveBeenCalledWith("at", null, "Arcula");
    expect(connections.record).toHaveBeenCalledWith("c1", { folderId: "folder-new" });
    expect(monthSheets.deleteAllByConnectionId).not.toHaveBeenCalled();
  });

  it("writes every month again when the folder was trashed", async () => {
    const fp = monthFingerprint(source("2026-10"), "en");
    dao.getMonthFingerprints.mockResolvedValue([source("2026-10"), source("2026-09")]);
    monthSheets.findAllByConnectionId.mockResolvedValue([
      sheet("2026-10", "s-10", fp),
      sheet("2026-09", "s-09", "stale"),
    ]);
    gateway.ensureFolder.mockResolvedValue("folder-new");

    await expect(useCase.execute(userId, now)).resolves.toEqual({ synced: 2, remaining: 0 });

    expect(monthSheets.deleteAllByConnectionId).toHaveBeenCalledWith("c1");
    expect(gateway.createSpreadsheet).toHaveBeenCalledTimes(2);
    expect(gateway.createSpreadsheet).toHaveBeenCalledWith("at", "Arcula – 2026-10", "folder-new");
  });

  it("writes at most a run’s worth of months and reports the rest", async () => {
    dao.getMonthFingerprints.mockResolvedValue(
      Array.from({ length: MAX_MONTHS_PER_RUN + 3 }, (_, i) =>
        source(toUtcMonth(addUtcMonths("2026-10-01", -i))),
      ),
    );

    await expect(useCase.execute(userId, now)).resolves.toEqual({
      synced: MAX_MONTHS_PER_RUN,
      remaining: 3,
    });
    expect(gateway.writeSheet).toHaveBeenCalledTimes(MAX_MONTHS_PER_RUN);
  });

  it("marks the connection revoked when the stored token can no longer be decrypted", async () => {
    connections.findRefreshToken.mockResolvedValue(null);

    await expect(useCase.execute(userId, now)).rejects.toThrow(ConflictException);

    expect(gateway.getAccessToken).not.toHaveBeenCalled();
    expect(connections.record).toHaveBeenCalledWith("c1", {
      status: "REVOKED",
      lastError: "Google refused the stored access",
    });
  });

  it("marks the connection revoked when Google refuses the token", async () => {
    gateway.getAccessToken.mockRejectedValue(new GoogleAccessRevokedError());

    await expect(useCase.execute(userId, now)).rejects.toThrow(ConflictException);

    expect(connections.record).toHaveBeenCalledWith("c1", {
      status: "REVOKED",
      lastError: "Google refused the stored access",
    });
    expect(connections.releaseSync).toHaveBeenCalledWith(
      userId,
      new Date(now.getTime() + SYNC_LOCK_MS),
    );
  });

  it("keeps what was written when rate limited, and leaves the rest for the next run", async () => {
    dao.getMonthFingerprints.mockResolvedValue([source("2026-10"), source("2026-09")]);
    gateway.writeSheet
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new GoogleRateLimitError());

    await expect(useCase.execute(userId, now)).resolves.toEqual({ synced: 1, remaining: 1 });
    expect(connections.record).toHaveBeenLastCalledWith("c1", {
      lastSyncedAt: now,
      lastError: null,
    });
  });

  it("records any other failure, answers 502 and releases the lock", async () => {
    gateway.writeSheet.mockRejectedValue(new Error("x".repeat(400)));

    await expect(useCase.execute(userId, now)).rejects.toThrow(BadGatewayException);

    expect(connections.record).toHaveBeenCalledWith("c1", {
      lastError: `2026-10: ${"x".repeat(400)}`.slice(0, 300),
    });
    expect(connections.record).not.toHaveBeenCalledWith(
      "c1",
      expect.objectContaining({ lastSyncedAt: now }),
    );
    expect(connections.releaseSync).toHaveBeenCalledWith(
      userId,
      new Date(now.getTime() + SYNC_LOCK_MS),
    );
  });

  it("does not look for trashed sheets when every month in the run is new", async () => {
    await useCase.execute(userId, now);
    expect(gateway.listTrashedSpreadsheets).not.toHaveBeenCalled();
  });

  it("makes a new spreadsheet for a month whose sheet is in the trash", async () => {
    monthSheets.findAllByConnectionId.mockResolvedValue([sheet("2026-10", "s-10", "stale")]);
    gateway.listTrashedSpreadsheets.mockResolvedValue(new Set(["s-10"]));

    await useCase.execute(userId, now);

    expect(gateway.listTrashedSpreadsheets).toHaveBeenCalledWith("at");
    expect(gateway.createSpreadsheet).toHaveBeenCalledWith("at", "Arcula – 2026-10", "folder-1");
    expect(gateway.writeSheet.mock.calls.map((call) => call[1])).toEqual(["new-sheet"]);
  });

  it("writes the other months when one keeps failing, then reports the failure", async () => {
    dao.getMonthFingerprints.mockResolvedValue([source("2026-10"), source("2026-09")]);
    gateway.writeSheet
      .mockRejectedValueOnce(new Error("Could not write the spreadsheet (HTTP 400)"))
      .mockResolvedValueOnce(undefined);

    await expect(useCase.execute(userId, now)).rejects.toThrow(BadGatewayException);

    expect(gateway.writeSheet).toHaveBeenCalledTimes(2);
    expect(monthSheets.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ month: "2026-09", fingerprint: expect.any(String) }),
    );
    expect(connections.record).toHaveBeenCalledWith("c1", {
      lastError: "2026-10: Could not write the spreadsheet (HTTP 400)",
      lastSyncedAt: now,
    });
  });

  it("keeps the last sync time when Google rate limits the run before it writes anything", async () => {
    gateway.ensureFolder.mockRejectedValue(new GoogleRateLimitError());

    await expect(useCase.execute(userId, now)).resolves.toEqual({ synced: 0, remaining: 1 });

    expect(connections.record).not.toHaveBeenCalled();
  });

  it("stops starting months once the run is over its time budget", async () => {
    dao.getMonthFingerprints.mockResolvedValue([source("2026-10"), source("2026-09")]);
    const start = 1_000_000;
    const clock = jest.spyOn(Date, "now").mockReturnValue(start);
    gateway.writeSheet.mockImplementation(async () => {
      clock.mockReturnValue(start + RUN_BUDGET_MS + 1);
    });

    await expect(useCase.execute(userId, now)).resolves.toEqual({ synced: 1, remaining: 1 });
    clock.mockRestore();
  });
});
