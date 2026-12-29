import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@arcula/database";
import { BackupService } from "../../src/modules/backup/backup.service";
import { restoreBackup } from "../../src/cli/restore-backup-command";
import { backupNow } from "../../src/cli/backup-now-command";
import type { PrismaService } from "../../src/infrastructure/prisma/prisma.service";
import { SETUP_LOCK_KEY } from "../../src/modules/auth/infrastructure/repositories/prisma-user.repository";
import { createCategory, createUser, prisma, resetDatabase, waitForLockWaiters } from "./database";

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

  it("brings back rows that point at each other: budgets, goals, investments, lists", async () => {
    const userId = await createUser();
    const group = await prisma.budgetGroup.create({
      data: { userId, name: "Casa", monthlyTarget: 500 },
    });
    const categoryId = await createCategory(userId);
    await prisma.category.update({
      where: { id: categoryId },
      data: { budgetGroupId: group.id },
    });
    const fund = await prisma.fund.create({
      data: { userId, name: "Viagem", amount: 100, date: new Date("2026-11-01"), categoryId },
    });
    const deposit = await prisma.fund.create({
      data: {
        userId,
        name: "Viagem",
        amount: 50,
        date: new Date("2026-11-02"),
        parentId: fund.id,
      },
    });
    const investment = await prisma.investment.create({
      data: {
        userId,
        name: "CDB",
        type: "FIXED_INCOME",
        amount: 1000,
        date: new Date("2026-11-03"),
        budgetGroupId: group.id,
      },
    });
    const movement = await prisma.investmentMovement.create({
      data: {
        userId,
        investmentId: investment.id,
        type: "APORTE",
        amount: 200,
        date: new Date("2026-11-04"),
      },
    });
    const row = {
      userId,
      categoryId,
      amount: 10,
      date: new Date("2026-11-05"),
      type: "EXPENSE" as const,
      status: "PAID" as const,
    };
    const opening = await prisma.transaction.create({
      data: { ...row, title: "CDB", investmentId: investment.id },
    });
    await prisma.transaction.create({
      data: { ...row, title: "Aporte", investmentMovementId: movement.id },
    });
    await prisma.transaction.create({
      data: { ...row, title: "Viagem", fundContributionId: deposit.id },
    });
    const list = await prisma.purchaseList.create({ data: { userId, name: "Cozinha" } });
    await prisma.purchaseWishlistItem.create({
      data: {
        userId,
        title: "Cozinha",
        price: 10,
        plannedDate: new Date("2026-12-01"),
        purchaseListId: list.id,
        transactionId: opening.id,
      },
    });
    const everything = async () => ({
      groups: await prisma.budgetGroup.findMany(),
      categories: await prisma.category.findMany(),
      funds: await prisma.fund.findMany({ orderBy: { date: "asc" } }),
      investments: await prisma.investment.findMany(),
      movements: await prisma.investmentMovement.findMany(),
      transactions: await prisma.transaction.findMany({ orderBy: { title: "asc" } }),
      wishlist: await prisma.purchaseWishlistItem.findMany(),
    });
    const before = await everything();

    const config = { get: (k: string) => ({ BACKUP_DIR: dir })[k] };
    await new BackupService(config as any, prisma as unknown as PrismaService).createSnapshot();
    const [file] = await readdir(dir);
    await resetDatabase();

    expect(await restoreBackup(join(dir, file!), quiet, freshClient())).toBe(0);
    expect(await everything()).toEqual(before);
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

  it("waits for a setup in flight under the setup lock, then refuses and restores nothing", async () => {
    await createUser();
    const config = { get: (k: string) => ({ BACKUP_DIR: dir })[k] };
    await new BackupService(config as any, prisma as unknown as PrismaService).createSnapshot();
    const [file] = await readdir(dir);
    await resetDatabase();

    const errors: string[] = [];
    let restoring!: Promise<number>;
    // A first-run setup holds the lock: the restore must wait for it, then see its account.
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETUP_LOCK_KEY})`;
        restoring = restoreBackup(
          join(dir, file!),
          { log: () => undefined, error: (l) => errors.push(l) },
          freshClient(),
        );
        await waitForLockWaiters(1);
        await tx.user.create({
          data: {
            email: "setup@home.test",
            passwordHash: "unused",
            role: "ADMIN",
            profile: { create: { displayName: "Setup" } },
          },
        });
      },
      { timeout: 15_000 },
    );

    expect(await restoring).toBe(1);
    expect(errors[0]).toMatch(/already has accounts/);
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.category.count()).toBe(0);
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

  it("writes a snapshot from the command line, and says when no target is set", async () => {
    await createUser();
    const lines: string[] = [];
    const out = { log: (l: string) => lines.push(l), error: (l: string) => lines.push(l) };
    const saved = { dir: process.env.BACKUP_DIR, url: process.env.DATABASE_URL };
    // The command boots its own Nest context, which reads the database URL from the environment.
    process.env.DATABASE_URL = process.env.INTEGRATION_DATABASE_URL;
    try {
      process.env.BACKUP_DIR = "";
      expect(await backupNow(out)).toBe(1);
      process.env.BACKUP_DIR = dir;
      expect(await backupNow(out)).toBe(0);
    } finally {
      // Assigning undefined would store the string "undefined".
      if (saved.dir === undefined) delete process.env.BACKUP_DIR;
      else process.env.BACKUP_DIR = saved.dir;
      if (saved.url === undefined) delete process.env.DATABASE_URL;
      else process.env.DATABASE_URL = saved.url;
    }
    expect(await readdir(dir)).toHaveLength(1);
    expect(lines.some((l) => l.startsWith("Snapshot written:"))).toBe(true);
  });
});
