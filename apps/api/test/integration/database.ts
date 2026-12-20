import { randomUUID } from "node:crypto";
import { PrismaClient } from "@arcula/database";
import type { PrismaService } from "../../src/infrastructure/prisma/prisma.service";
import { PrismaUnitOfWork } from "../../src/infrastructure/unit-of-work/prisma-unit-of-work";

/**
 * Every spec here empties the database between tests, so the URL must name a
 * throwaway database: on this machine, a local one whose name ends in "_test".
 * Anything else is refused before a single query runs.
 */
function testDatabaseUrl(): string {
  const url = process.env.INTEGRATION_DATABASE_URL;
  if (!url) {
    throw new Error(
      "INTEGRATION_DATABASE_URL is not set. See apps/api/AGENTS.md for how to start the test database.",
    );
  }
  const { hostname, pathname } = new URL(url);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname) || !pathname.endsWith("_test")) {
    throw new Error(
      "INTEGRATION_DATABASE_URL must point at a local database whose name ends in _test.",
    );
  }
  return url;
}

/**
 * Prisma sizes its pool from the CPU count, which is 3 connections on a small
 * CI runner. A race test needs at least 4 at once: the lock holder, two
 * contenders and the poll that waits for them, so the size is fixed here.
 */
function withPoolSize(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set("connection_limit", "10");
  return parsed.toString();
}

export const prisma = new PrismaClient({
  datasources: { db: { url: withPoolSize(testDatabaseUrl()) } },
});
export const uow = new PrismaUnitOfWork(prisma as unknown as PrismaService);

/** Every table cascades from profiles, so this empties them all. */
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "users", "instance_settings" CASCADE');
}

export async function createUser(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `${id}@example.test`,
      passwordHash: "unused",
      profile: { create: { displayName: "Test user" } },
    },
  });
  return id;
}

export async function createCategory(userId: string): Promise<string> {
  const category = await prisma.category.create({
    data: { userId, name: "Casa", type: "EXPENSE" },
  });
  return category.id;
}

/** The database clock, so a test never compares it with this machine's. */
export async function databaseNow(): Promise<Date> {
  const [row] = await prisma.$queryRaw<[{ now: Date }]>`SELECT clock_timestamp() AS now`;
  return row.now;
}

/**
 * Runs the contenders while another transaction holds the row's lock, and lets
 * go only once both are blocked on it. Started freely, two calls on a pool
 * often run one after the other, and then even a read-then-write that is not
 * atomic would pass a "only one wins" test.
 */
export async function raceOnLockedRow<T>(
  table: string,
  id: string,
  contenders: Array<() => Promise<T>>,
): Promise<T[]> {
  let results!: Promise<T[]>;
  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRawUnsafe(`SELECT 1 FROM "${table}" WHERE "id" = $1::uuid FOR UPDATE`, id);
      results = Promise.all(contenders.map((start) => start()));
      await waitForLockWaiters(contenders.length);
    },
    { timeout: 15_000 },
  );
  return results;
}

export async function waitForLockWaiters(count: number): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const [row] = await prisma.$queryRaw<[{ waiting: number }]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row.waiting >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error(`Only some of the ${count} contenders reached the row lock`);
}
