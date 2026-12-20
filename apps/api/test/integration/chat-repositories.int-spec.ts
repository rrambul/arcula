import { PrismaAssistantMemoryRepository } from "../../src/modules/chat/infrastructure/repositories/prisma-assistant-memory.repository";
import { PrismaProposedActionRepository } from "../../src/modules/chat/infrastructure/repositories/prisma-proposed-action.repository";
import { createUser, prisma, raceOnLockedRow, resetDatabase, uow } from "./database";

describe("chat repositories on Postgres", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  describe("proposed actions", () => {
    const repo = new PrismaProposedActionRepository(uow);
    const propose = (userId: string, expiresAt: Date) =>
      repo.create({
        userId,
        threadId: null,
        kind: "create_category",
        payload: {},
        preview: {},
        summary: "s",
        expiresAt,
      });

    it("lets exactly one of two concurrent claims win", async () => {
      const userId = await createUser();
      const now = new Date();
      const live = await propose(userId, new Date(now.getTime() + 60_000));

      const claim = () => repo.claim(live.id, userId, now);
      const results = await raceOnLockedRow("proposed_actions", live.id, [claim, claim]);

      expect(results.filter(Boolean)).toHaveLength(1);
      expect((await repo.findOne(live.id, userId))!.status).toBe("EXECUTING");
    });

    it("refuses to claim an expired proposal or another user's", async () => {
      const userId = await createUser();
      const otherId = await createUser();
      const now = new Date();
      const expired = await propose(userId, new Date(now.getTime() - 60_000));
      const live = await propose(userId, new Date(now.getTime() + 60_000));

      expect(await repo.claim(expired.id, userId, now)).toBe(false);
      expect(await repo.claim(live.id, otherId, now)).toBe(false);
      expect((await repo.findOne(live.id, userId))!.status).toBe("PENDING");
    });

    it("confirms only for the owner, and the sweep expires what is left", async () => {
      const userId = await createUser();
      const otherId = await createUser();
      const now = new Date();
      const live = await propose(userId, new Date(now.getTime() + 60_000));
      await propose(userId, new Date(now.getTime() - 60_000));
      await repo.claim(live.id, userId, now);

      await expect(
        repo.markConfirmed(live.id, otherId, { resultId: null, affectedCount: 1 }),
      ).rejects.toThrow();
      expect(
        (await repo.markConfirmed(live.id, userId, { resultId: null, affectedCount: 1 })).status,
      ).toBe("CONFIRMED");
      expect(await repo.expirePending(now)).toBe(1);
    });
  });

  describe("assistant memories", () => {
    const repo = new PrismaAssistantMemoryRepository(uow);
    const facts = (userId: string, contents: string[]) =>
      contents.map((content) => ({ userId, kind: "FACT" as const, content, sourceThreadId: null }));
    const stored = async (userId: string) =>
      (
        await prisma.assistantMemory.findMany({ where: { userId }, orderBy: { content: "asc" } })
      ).map((m) => m.content);

    it("prunes the oldest memory first and keeps the whole new batch", async () => {
      const userId = await createUser();
      await prisma.assistantMemory.create({
        data: { userId, kind: "FACT", content: "old", createdAt: new Date("2026-01-01T00:00:00Z") },
      });

      await uow.run(async () => {
        await repo.createMany(facts(userId, ["a", "b", "c"]));
        await repo.pruneToLimit(userId, 3);
      });

      expect(await stored(userId)).toEqual(["a", "b", "c"]);
    });

    it("cuts through a batch that shares one createdAt by id, the same way every time", async () => {
      const userId = await createUser();
      await repo.createMany(facts(userId, ["a", "b", "c"]));
      const rows = await prisma.assistantMemory.findMany({ where: { userId } });
      expect(new Set(rows.map((m) => m.createdAt.getTime())).size).toBe(1);
      const expected = rows
        .sort((x, y) => (x.id < y.id ? 1 : -1))
        .slice(0, 2)
        .map((m) => m.content)
        .sort();

      await repo.pruneToLimit(userId, 2);

      expect(await stored(userId)).toEqual(expected);
    });
  });
});
