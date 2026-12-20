import "reflect-metadata";
import { Test, TestingModule } from "@nestjs/testing";
import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { SCHEDULE_CRON_OPTIONS } from "@nestjs/schedule/dist/schedule.constants";
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "crypto";
import { gunzipSync } from "zlib";
import { BackupService } from "./backup.service";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { decryptSnapshot } from "./snapshot-crypto";

jest.mock("@supabase/supabase-js", () => ({ createClient: jest.fn() }));
const mockedCreateClient = createClient as unknown as jest.Mock;

const TABLE_COUNT = 17;

// Tables in dump order; transactions (index 6) seeded with 2 rows.
function txResult() {
  const arrays: unknown[][] = Array.from({ length: TABLE_COUNT }, () => []);
  arrays[6] = [
    { id: "t1", amount: 10 },
    { id: "t2", amount: 20 },
  ];
  return arrays;
}

function buildStorage(overrides: Record<string, jest.Mock> = {}) {
  const bucketApi = {
    upload: overrides.upload ?? jest.fn().mockResolvedValue({ error: null }),
    list: overrides.list ?? jest.fn().mockResolvedValue({ data: [], error: null }),
    remove: overrides.remove ?? jest.fn().mockResolvedValue({ error: null }),
  };
  return {
    bucketApi,
    storage: {
      createBucket: jest.fn().mockResolvedValue({ error: null }),
      from: jest.fn(() => bucketApi),
    },
  };
}

function prismaMock(tx: jest.Mock) {
  const models = [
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
    "feedback",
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

const CREDS = {
  SUPABASE_URL: "https://proj.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

describe("BackupService", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it("skips (returns null) when Supabase credentials are missing", async () => {
    const svc = await makeService({}, jest.fn());
    expect(await svc.createSnapshot()).toBeNull();
    expect(mockedCreateClient).not.toHaveBeenCalled();
  });

  it("dumps all tables, uploads a gzipped snapshot, and reports counts", async () => {
    const { storage, bucketApi } = buildStorage();
    mockedCreateClient.mockReturnValue({ storage });
    const prismaTx = jest.fn().mockResolvedValue(txResult());

    const svc = await makeService(CREDS, prismaTx);
    const result = await svc.createSnapshot();

    expect(result).not.toBeNull();
    expect(result!.tableCounts.transactions).toBe(2);
    expect(result!.tableCounts.chatThreads).toBe(0);
    expect(result!.path).toMatch(/^snapshots\/arcula-.*\.json\.gz$/);
    expect(result!.sizeBytes).toBeGreaterThan(0);
    expect(result!.encrypted).toBe(false);
    expect(storage.createBucket).toHaveBeenCalledWith("db-backups", { public: false });
    // Uploaded a Buffer with the gzip content type.
    const [uploadPath, body, opts] = bucketApi.upload.mock.calls[0]!;
    expect(uploadPath).toMatch(/^snapshots\//);
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(opts).toMatchObject({ contentType: "application/gzip" });
  });

  it("throws when the storage upload fails", async () => {
    const { storage } = buildStorage({
      upload: jest.fn().mockResolvedValue({ error: { message: "boom" } }),
    });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    await expect(svc.createSnapshot()).rejects.toThrow(/boom/);
  });

  it("handleCron runs a pruning snapshot and swallows errors", async () => {
    // Success path.
    const ok = buildStorage();
    mockedCreateClient.mockReturnValue({ storage: ok.storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));
    const spy = jest.spyOn(svc, "createSnapshot");
    await expect(svc.handleCron()).resolves.toBeUndefined();
    expect(ok.bucketApi.upload).toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith({ prune: true });
    expect(ok.bucketApi.list).toHaveBeenCalled();

    // Failure path must not throw out of the cron.
    const bad = buildStorage({
      upload: jest.fn().mockResolvedValue({ error: { message: "nope" } }),
    });
    mockedCreateClient.mockReturnValue({ storage: bad.storage });
    const svc2 = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));
    await expect(svc2.handleCron()).resolves.toBeUndefined();
  });

  it("prunes the oldest snapshots beyond the retention limit", async () => {
    const many = Array.from({ length: 33 }, (_, i) => ({
      name: `arcula-${String(i).padStart(3, "0")}.json.gz`,
    }));
    const remove = jest.fn().mockResolvedValue({ error: null });
    const { storage, bucketApi } = buildStorage({
      list: jest.fn().mockResolvedValue({ data: many, error: null }),
      remove,
    });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    await svc.createSnapshot({ prune: true });

    // 33 present, keep 30 → remove the 3 oldest.
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove.mock.calls[0]![0]).toEqual([
      "snapshots/arcula-000.json.gz",
      "snapshots/arcula-001.json.gz",
      "snapshots/arcula-002.json.gz",
    ]);
    expect(bucketApi.upload).toHaveBeenCalled();
  });

  it('silently ignores an "already exists" error from createBucket', async () => {
    const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { storage } = buildStorage();
    storage.createBucket.mockResolvedValue({ error: { message: "The resource already exists" } });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    expect(await svc.createSnapshot()).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns (but continues) when createBucket fails with any other error", async () => {
    const warn = jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { storage, bucketApi } = buildStorage();
    storage.createBucket.mockResolvedValue({ error: { message: "permission denied" } });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    expect(await svc.createSnapshot()).not.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("permission denied"));
    expect(bucketApi.upload).toHaveBeenCalled();
  });

  it("skips an overlapping snapshot and runs again once the first finishes", async () => {
    jest.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    const { storage, bucketApi } = buildStorage();
    mockedCreateClient.mockReturnValue({ storage });
    let release!: (rows: unknown[][]) => void;
    const gate = new Promise<unknown[][]>((resolve) => {
      release = resolve;
    });
    const prismaTx = jest
      .fn()
      .mockImplementationOnce(() => gate)
      .mockResolvedValue(txResult());
    const svc = await makeService(CREDS, prismaTx);

    const first = svc.createSnapshot(); // hangs on the DB dump
    expect(await svc.createSnapshot()).toBeNull(); // guarded by this.running

    release(txResult());
    expect(await first).not.toBeNull();
    expect(bucketApi.upload).toHaveBeenCalledTimes(1);

    // The finally block reset the guard — the next trigger runs a fresh snapshot.
    expect(await svc.createSnapshot()).not.toBeNull();
    expect(bucketApi.upload).toHaveBeenCalledTimes(2);
  });

  it("prune: skips removal when list errors or returns no data", async () => {
    for (const listResult of [
      { data: null, error: { message: "list failed" } },
      { data: null, error: null },
    ]) {
      const remove = jest.fn().mockResolvedValue({ error: null });
      const { storage } = buildStorage({ list: jest.fn().mockResolvedValue(listResult), remove });
      mockedCreateClient.mockReturnValue({ storage });
      const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

      expect(await svc.createSnapshot({ prune: true })).not.toBeNull();
      expect(remove).not.toHaveBeenCalled();
    }
  });

  it("prune: keeps everything at or below the retention limit and ignores non-snapshot files", async () => {
    // 30 snapshots + noise files: nothing to prune once non-.json.gz names are filtered.
    const files = [
      ...Array.from({ length: 30 }, (_, i) => ({
        name: `arcula-${String(i).padStart(3, "0")}.json.gz`,
      })),
      { name: "readme.txt" },
      { name: "arcula-999.json" },
    ];
    const remove = jest.fn().mockResolvedValue({ error: null });
    const { storage } = buildStorage({
      list: jest.fn().mockResolvedValue({ data: files, error: null }),
      remove,
    });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    expect(await svc.createSnapshot({ prune: true })).not.toBeNull();
    expect(remove).not.toHaveBeenCalled();
  });

  it("prune: excludes non-snapshot files from retention math and tolerates remove errors", async () => {
    // 31 snapshots + noise: exactly the 1 oldest .json.gz goes; noise never does.
    const files = [
      { name: "aaa-not-a-snapshot.txt" },
      ...Array.from({ length: 31 }, (_, i) => ({
        name: `arcula-${String(i).padStart(3, "0")}.json.gz`,
      })),
    ];
    const remove = jest.fn().mockResolvedValue({ error: { message: "remove failed" } });
    const { storage } = buildStorage({
      list: jest.fn().mockResolvedValue({ data: files, error: null }),
      remove,
    });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    // A failing remove must not fail the snapshot itself.
    expect(await svc.createSnapshot({ prune: true })).not.toBeNull();
    expect(remove).toHaveBeenCalledWith(["snapshots/arcula-000.json.gz"]);
  });

  it("prune: counts encrypted and plain snapshots together in the retention window", async () => {
    const files = [
      ...Array.from({ length: 16 }, (_, i) => ({
        name: `arcula-${String(i).padStart(3, "0")}.json.gz`,
      })),
      ...Array.from({ length: 16 }, (_, i) => ({
        name: `arcula-${String(16 + i).padStart(3, "0")}.json.gz.enc`,
      })),
    ];
    const remove = jest.fn().mockResolvedValue({ error: null });
    const { storage } = buildStorage({
      list: jest.fn().mockResolvedValue({ data: files, error: null }),
      remove,
    });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    await svc.createSnapshot({ prune: true });

    // 32 snapshots in total, keep 30 → the 2 oldest (plain) go.
    expect(remove).toHaveBeenCalledWith([
      "snapshots/arcula-000.json.gz",
      "snapshots/arcula-001.json.gz",
    ]);
  });

  it("does not prune by default or when prune is false (on-demand runs)", async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      name: `arcula-${String(i).padStart(3, "0")}.json.gz`,
    }));
    const remove = jest.fn().mockResolvedValue({ error: null });
    const list = jest.fn().mockResolvedValue({ data: many, error: null });
    const { storage } = buildStorage({ list, remove });
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(txResult()));

    expect(await svc.createSnapshot()).not.toBeNull();
    expect(await svc.createSnapshot({ prune: false })).not.toBeNull();

    expect(list).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });

  it("encrypts the snapshot when BACKUP_ENCRYPTION_KEY is set", async () => {
    const key = randomBytes(32);
    const { storage, bucketApi } = buildStorage();
    mockedCreateClient.mockReturnValue({ storage });
    const svc = await makeService(
      { ...CREDS, BACKUP_ENCRYPTION_KEY: key.toString("base64") },
      jest.fn().mockResolvedValue(txResult()),
    );

    const result = await svc.createSnapshot();

    expect(result!.encrypted).toBe(true);
    expect(result!.path).toMatch(/\.json\.gz\.enc$/);
    const [, body, opts] = bucketApi.upload.mock.calls[0]!;
    expect(opts).toMatchObject({ contentType: "application/octet-stream" });
    expect(result!.sizeBytes).toBe((body as Buffer).length);
    // Not a gzip stream on the wire (no 1f 8b magic)...
    expect((body as Buffer).subarray(0, 2).equals(Buffer.from([0x1f, 0x8b]))).toBe(false);
    // ...but the key recovers the exact snapshot.
    const parsed = JSON.parse(gunzipSync(decryptSnapshot(body as Buffer, key)).toString("utf8"));
    expect(parsed.version).toBe(1);
    expect(parsed.tables.transactions).toHaveLength(2);
  });

  it("refuses to construct with a malformed BACKUP_ENCRYPTION_KEY", async () => {
    await expect(
      makeService({ ...CREDS, BACKUP_ENCRYPTION_KEY: "not-a-key" }, jest.fn()),
    ).rejects.toThrow(/BACKUP_ENCRYPTION_KEY/);
  });

  it("uploads a v1 envelope where Decimal serializes to string and Date to ISO", async () => {
    const { storage, bucketApi } = buildStorage();
    mockedCreateClient.mockReturnValue({ storage });
    const arrays: unknown[][] = Array.from({ length: TABLE_COUNT }, () => []);
    // Prisma Decimal serializes through its toJSON() → string, Date → toISOString().
    const decimalLike = { toJSON: () => "123.45" };
    arrays[6] = [{ id: "t1", amount: decimalLike, date: new Date("2026-07-01T12:00:00.000Z") }];
    const svc = await makeService(CREDS, jest.fn().mockResolvedValue(arrays));

    expect(await svc.createSnapshot()).not.toBeNull();

    const body = bucketApi.upload.mock.calls[0]![1] as Buffer;
    const parsed = JSON.parse(gunzipSync(body).toString("utf8"));
    expect(parsed.version).toBe(1);
    expect(Object.keys(parsed.tables)).toHaveLength(TABLE_COUNT);
    expect(Object.keys(parsed.tables)).toEqual(
      expect.arrayContaining(["chatThreads", "chatMessages", "assistantMemories"]),
    );
    expect(parsed.tables.transactions).toEqual([
      { id: "t1", amount: "123.45", date: "2026-07-01T12:00:00.000Z" },
    ]);
  });

  it("registers handleCron as a daily cron at 05:00 UTC", () => {
    const meta = Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, BackupService.prototype.handleCron) as {
      cronTime: string;
    };
    expect(meta).toBeDefined();
    expect(meta.cronTime).toBe("0 5 * * *");
  });
});
