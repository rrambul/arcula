import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@arcula/database";
import { BackupService } from "../../src/modules/backup/backup.service";
import { restoreBackup } from "../../src/cli/restore-backup-command";
import type { PrismaService } from "../../src/infrastructure/prisma/prisma.service";
import { createCategory, createUser, prisma, resetDatabase } from "./database";

/**
 * A backup made on one install restores on a new one: write an encrypted
 * snapshot, empty the database, load the snapshot back, and every row returns.
 */
describe("backup and restore on Postgres", () => {
  let dir: string;
  const key = randomBytes(32).toString("hex");
  const quiet = { log: () => undefined, error: () => undefined };
  /** The restore disconnects its client when done, so each run gets its own. */
  const freshClient = () =>
    new PrismaClient({ datasources: { db: { url: process.env.INTEGRATION_DATABASE_URL } } });

  beforeEach(async () => {
    await resetDatabase();
    dir = await mkdtemp(join(tmpdir(), "arcula-restore-"));
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));
  afterAll(() => prisma.$disconnect());

  const counts = async () => ({
    users: await prisma.user.count(),
    profiles: await prisma.profile.count(),
    categories: await prisma.category.count(),
    transactions: await prisma.transaction.count(),
    settings: await prisma.instanceSettings.count(),
  });

  it("brings back every login and row on an empty install", async () => {
    const ana = await createUser();
    const bia = await createUser();
    const category = await createCategory(ana);
    await createCategory(bia);
    await prisma.transaction.create({
      data: {
        userId: ana,
        categoryId: category,
        title: "Mercado",
        amount: "123.45",
        date: new Date("2026-11-05"),
        type: "EXPENSE",
        status: "PAID",
      },
    });
    await prisma.instanceSettings.create({ data: { id: 1, signupMode: "OPEN" } });
    const before = await counts();
    const anaBefore = await prisma.user.findUniqueOrThrow({ where: { id: ana } });

    const config = { get: (k: string) => ({ BACKUP_DIR: dir, BACKUP_ENCRYPTION_KEY: key })[k] };
    const backup = new BackupService(config as any, prisma as unknown as PrismaService);
    const result = await backup.createSnapshot();
    expect(result?.encrypted).toBe(true);
    const [file] = await readdir(dir);

    await resetDatabase();
    expect((await counts()).users).toBe(0);

    expect(await restoreBackup(join(dir, file!), quiet, freshClient(), key)).toBe(0);
    expect(await counts()).toEqual(before);
    const anaAfter = await prisma.user.findUniqueOrThrow({ where: { id: ana } });
    expect(anaAfter.passwordHash).toBe(anaBefore.passwordHash);
    const tx = await prisma.transaction.findFirstOrThrow();
    expect(Number(tx.amount)).toBe(123.45);
  });

  it("refuses to restore into an install that already has accounts", async () => {
    await createUser();
    const config = { get: (k: string) => ({ BACKUP_DIR: dir })[k] };
    await new BackupService(config as any, prisma as unknown as PrismaService).createSnapshot();
    const [file] = await readdir(dir);
    const errors: string[] = [];
    const code = await restoreBackup(
      join(dir, file!),
      { log: () => undefined, error: (l) => errors.push(l) },
      freshClient(),
    );
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/already has accounts/);
  });

  it("needs the key for an encrypted snapshot, and a file name", async () => {
    await createUser();
    const config = { get: (k: string) => ({ BACKUP_DIR: dir, BACKUP_ENCRYPTION_KEY: key })[k] };
    await new BackupService(config as any, prisma as unknown as PrismaService).createSnapshot();
    const [file] = await readdir(dir);
    await resetDatabase();
    await expect(restoreBackup(join(dir, file!), quiet, freshClient(), "")).rejects.toThrow(
      /BACKUP_ENCRYPTION_KEY/,
    );
    expect(await restoreBackup(undefined, quiet, freshClient())).toBe(2);
  });
});
