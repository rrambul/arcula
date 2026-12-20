import { readFile } from "node:fs/promises";
import { parseSnapshot, restore } from "../modules/backup/restore-snapshot";
import { SETUP_LOCK_KEY } from "../modules/auth/infrastructure/repositories/prisma-user.repository";
import { restoreBackup } from "./restore-backup-command";

jest.mock("node:fs/promises", () => ({ readFile: jest.fn() }));
jest.mock("../modules/backup/restore-snapshot", () => ({
  parseSnapshot: jest.fn(),
  restore: jest.fn(),
}));

describe("restoreBackup", () => {
  const snapshot = { tables: {} };
  let tx: { $executeRaw: jest.Mock; user: { count: jest.Mock } };
  let prisma: { $transaction: jest.Mock; $disconnect: jest.Mock };
  let out: { log: jest.Mock; error: jest.Mock };
  let order: string[];

  beforeEach(() => {
    order = [];
    jest.mocked(readFile).mockResolvedValue(Buffer.from("gz"));
    jest.mocked(parseSnapshot).mockReturnValue(snapshot as never);
    jest.mocked(restore).mockImplementation(() => {
      order.push("restore");
      return Promise.resolve({} as never);
    });
    tx = {
      $executeRaw: jest.fn(() => {
        order.push("lock");
        return Promise.resolve(1);
      }),
      user: {
        count: jest.fn(() => {
          order.push("count");
          return Promise.resolve(0);
        }),
      },
    };
    prisma = {
      $transaction: jest.fn((work: (t: typeof tx) => Promise<unknown>) => work(tx)),
      $disconnect: jest.fn().mockResolvedValue(undefined),
    };
    out = { log: jest.fn(), error: jest.fn() };
  });

  afterEach(() => jest.clearAllMocks());

  const run = () => restoreBackup("/backups/arcula-2026-12-01.json.gz", out, prisma as any, "key");

  it("restores inside one transaction, under the setup lock, after checking for accounts", async () => {
    await expect(run()).resolves.toBe(0);

    expect(parseSnapshot).toHaveBeenCalledWith(
      "arcula-2026-12-01.json.gz",
      expect.any(Buffer),
      "key",
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 30 * 60_000,
    });
    const [strings, key] = tx.$executeRaw.mock.calls[0] as unknown as [string[], number];
    expect(strings.join("?")).toBe("SELECT pg_advisory_xact_lock(?)");
    expect(key).toBe(SETUP_LOCK_KEY);
    expect(order).toEqual(["lock", "count", "restore"]);
    expect(restore).toHaveBeenCalledWith(tx, snapshot, out.log);
    expect(out.log).toHaveBeenCalledWith(
      "Restore complete. Everyone signs in again with their old password.",
    );
    expect(prisma.$disconnect).toHaveBeenCalled();
  });

  it("answers 1 and restores nothing when an account exists once it holds the lock", async () => {
    tx.user.count.mockImplementation(() => {
      order.push("count");
      return Promise.resolve(1);
    });
    await expect(run()).resolves.toBe(1);
    expect(order).toEqual(["lock", "count"]);
    expect(restore).not.toHaveBeenCalled();
    expect(out.error).toHaveBeenCalledWith(
      "This install already has accounts. Restore into a new, empty install (before setup).",
    );
    expect(out.log).not.toHaveBeenCalled();
    expect(prisma.$disconnect).toHaveBeenCalled();
  });

  it("rethrows any other error and still disconnects", async () => {
    jest.mocked(restore).mockRejectedValue(new Error("disk full"));
    await expect(run()).rejects.toThrow("disk full");
    expect(out.error).not.toHaveBeenCalled();
    expect(prisma.$disconnect).toHaveBeenCalled();
  });

  it("rethrows a snapshot it cannot read, before opening a transaction", async () => {
    jest.mocked(parseSnapshot).mockImplementation(() => {
      throw new Error("BACKUP_ENCRYPTION_KEY is needed");
    });
    await expect(run()).rejects.toThrow("BACKUP_ENCRYPTION_KEY");
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.$disconnect).toHaveBeenCalled();
  });

  it("answers 2 without a file", async () => {
    await expect(restoreBackup(undefined, out, prisma as any, "key")).resolves.toBe(2);
    expect(out.error).toHaveBeenCalledWith(expect.stringContaining("Usage:"));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
