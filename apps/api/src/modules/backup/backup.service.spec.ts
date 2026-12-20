import "reflect-metadata";
import { Test, TestingModule } from "@nestjs/testing";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SCHEDULE_CRON_OPTIONS } from "@nestjs/schedule/dist/schedule.constants";
import { randomBytes } from "crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { gunzipSync } from "zlib";
import { BACKUP_TABLES, BackupService } from "./backup.service";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { decryptSnapshot } from "./snapshot-crypto";

const TABLE_COUNT = BACKUP_TABLES.length;
const TRANSACTIONS = BACKUP_TABLES.indexOf("transactions");

// Tables in dump order; transactions seeded with 2 rows.
function txResult() {
  const arrays: unknown[][] = Array.from({ length: TABLE_COUNT }, () => []);
  arrays[TRANSACTIONS] = [
    { id: "t1", amount: 10 },
    { id: "t2", amount: 20 },
  ];
  return arrays;
}

function prismaMock(tx: jest.Mock) {
  const models = [
    "user",
    "instanceSettings",
    "profile",
    "category",
    "budgetGroup",
    "budgetGroupMonthlyTarget",
    "creditCard",
    "fund",
    "transaction",
    "installmentPurchase",
    "investment",
    "investmentMovement",
    "purchaseWishlistItem",
    "purchaseList",
    "purchaseListItem",
    "chatThread",
    "chatMessage",
    "assistantMemory",
  ];
  const mock: Record<string, unknown> = { $transaction: tx };
  for (const m of models) mock[m] = { findMany: jest.fn().mockResolvedValue([]) };
  return mock;
}

async function makeService(configValues: Record<string, string | undefined>, prismaTx: jest.Mock) {
  const module: TestingModule = await Test.createTestingModule({
    providers: [
      BackupService,
      { provide: ConfigService, useValue: { get: (k: string) => configValues[k] } },
      { provide: PrismaService, useValue: prismaMock(prismaTx) },
    ],
  }).compile();
  return module.get(BackupService);
}

const snapshotFile = (name: string) => `arcula-${name}.json.gz`;

describe("BackupService", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), "arcula-backup-"));
    jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await rm(dir, { recursive: true, force: true });
  });

  it("skips (returns null) when no target is set", async () => {
    const svc = await makeService({}, jest.fn());
    expect(await svc.createSnapshot()).toBeNull();
  });

  it("dumps every table, users included, into a gzipped file in BACKUP_DIR", async () => {
    const svc = await makeService({ BACKUP_DIR: dir }, jest.fn().mockResolvedValue(txResult()));
    const result = await svc.createSnapshot();

    expect(result).toMatchObject({ encrypted: false });
    expect(result!.tableCounts.transactions).toBe(2);
    expect(result!.paths).toHaveLength(1);
    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^arcula-.*\.json\.gz$/);
    const parsed = JSON.parse(gunzipSync(await readFile(join(dir, files[0]!))).toString("utf8"));
    expect(parsed.version).toBe(1);
    expect(Object.keys(parsed.tables)).toEqual([...BACKUP_TABLES]);
    expect(Object.keys(parsed.tables)).toContain("users");
  });

  it("serializes Decimal to string and Date to ISO", async () => {
    const arrays: unknown[][] = Array.from({ length: TABLE_COUNT }, () => []);
    // Prisma Decimal serializes through its toJSON() → string, Date → toISOString().
    const decimalLike = { toJSON: () => "123.45" };
    arrays[TRANSACTIONS] = [
      { id: "t1", amount: decimalLike, date: new Date("2026-07-01T12:00:00.000Z") },
    ];
    const svc = await makeService({ BACKUP_DIR: dir }, jest.fn().mockResolvedValue(arrays));
    await svc.createSnapshot();
    const [file] = await readdir(dir);
    const parsed = JSON.parse(gunzipSync(await readFile(join(dir, file!))).toString("utf8"));
    expect(parsed.tables.transactions).toEqual([
      { id: "t1", amount: "123.45", date: "2026-07-01T12:00:00.000Z" },
    ]);
  });

  it("encrypts the snapshot when BACKUP_ENCRYPTION_KEY is set", async () => {
    const key = randomBytes(32);
    const svc = await makeService(
      { BACKUP_DIR: dir, BACKUP_ENCRYPTION_KEY: key.toString("hex") },
      jest.fn().mockResolvedValue(txResult()),
    );
    const result = await svc.createSnapshot();
    expect(result!.encrypted).toBe(true);
    const [file] = await readdir(dir);
    expect(file).toMatch(/\.json\.gz\.enc$/);
    const body = await readFile(join(dir, file!));
    const parsed = JSON.parse(gunzipSync(decryptSnapshot(body, key)).toString("utf8"));
    expect(parsed.tables.transactions).toHaveLength(2);
  });

  it("refuses to construct with a malformed BACKUP_ENCRYPTION_KEY", async () => {
    await expect(
      makeService({ BACKUP_DIR: dir, BACKUP_ENCRYPTION_KEY: "not-a-key" }, jest.fn()),
    ).rejects.toThrow(/BACKUP_ENCRYPTION_KEY/);
  });

  it("prunes the oldest snapshots beyond BACKUP_RETENTION, and only when asked", async () => {
    for (const stamp of ["2026-01-01", "2026-01-02", "2026-01-03"]) {
      await writeFile(join(dir, snapshotFile(stamp)), "x");
    }
    await writeFile(join(dir, "notes.txt"), "keep me");
    const svc = await makeService(
      { BACKUP_DIR: dir, BACKUP_RETENTION: "2" },
      jest.fn().mockResolvedValue(txResult()),
    );

    await svc.createSnapshot();
    expect((await readdir(dir)).filter((f) => f.startsWith("arcula-"))).toHaveLength(4);

    await svc.createSnapshot({ prune: true });
    const left = (await readdir(dir)).sort();
    expect(left.filter((f) => f.startsWith("arcula-"))).toHaveLength(2);
    expect(left).toContain("notes.txt");
    expect(left).not.toContain(snapshotFile("2026-01-01"));
  });

  it("writes to every target, then fails the run when one of them failed", async () => {
    const svc = await makeService(
      {
        BACKUP_DIR: dir,
        BACKUP_S3_BUCKET: "b",
        BACKUP_S3_ACCESS_KEY_ID: "k",
        BACKUP_S3_SECRET_ACCESS_KEY: "s",
        BACKUP_S3_ENDPOINT: "http://127.0.0.1:9",
      },
      jest.fn().mockResolvedValue(txResult()),
    );
    await expect(svc.createSnapshot()).rejects.toThrow(/Snapshot write failed \(s3: /);
    // The local copy was still written.
    expect(await readdir(dir)).toHaveLength(1);
  }, 20_000);

  it("skips an overlapping snapshot and runs again once the first finishes", async () => {
    let release!: (v: unknown[][]) => void;
    const tx = jest
      .fn()
      .mockImplementationOnce(() => new Promise<unknown[][]>((resolve) => (release = resolve)))
      .mockResolvedValue(txResult());
    const svc = await makeService({ BACKUP_DIR: dir }, tx);

    const first = svc.createSnapshot();
    expect(await svc.createSnapshot()).toBeNull();
    release(txResult());
    expect(await first).not.toBeNull();
    expect(await svc.createSnapshot()).not.toBeNull();
  });

  it("handleCron runs a pruning snapshot and swallows errors", async () => {
    const svc = await makeService({ BACKUP_DIR: dir }, jest.fn().mockResolvedValue(txResult()));
    const spy = jest.spyOn(svc, "createSnapshot");
    await svc.handleCron();
    expect(spy).toHaveBeenCalledWith({ prune: true });

    spy.mockRejectedValueOnce(new Error("disk full"));
    await expect(svc.handleCron()).resolves.toBeUndefined();
    expect(Logger.prototype.error).toHaveBeenCalledWith("DB snapshot failed: disk full");
  });

  it("registers handleCron as a daily cron at 05:00 UTC", () => {
    const meta = Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, BackupService.prototype.handleCron) as {
      cronTime: string;
    };
    expect(meta.cronTime).toBe("0 5 * * *");
  });
});
