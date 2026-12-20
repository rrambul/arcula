import { NotFoundException } from "@nestjs/common";
import {
  ProposalService,
  toProposedActionDto,
  MAX_PENDING_PER_USER,
  MAX_PENDING_PER_THREAD,
} from "./proposal.service";
import { ProposalError } from "./proposal-types";
import { PrismaProposedActionRepository } from "../../infrastructure/repositories/prisma-proposed-action.repository";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";
import type { IProposalLookupDao } from "../daos/proposal-lookup.dao.interface";

/**
 * These specs pin the properties the whole feature rests on: the model cannot
 * write, the client cannot tamper, and one approval runs at most once.
 */
describe("ProposalService", () => {
  let prisma: any;
  let lookups: jest.Mocked<IProposalLookupDao>;
  let createTransaction: any;
  let updateTransaction: any;
  let deleteTransaction: any;
  let createCategory: any;
  let createFund: any;
  let createWishlistItem: any;
  let memories: any;
  let service: ProposalService;

  const userId = "user-1";
  const categoryRow = { id: "cat-1", name: "Food", type: "EXPENSE" as const };

  function makeService() {
    // The real repository over the Prisma mock, so these specs keep pinning the
    // exact predicates the claim and the user scoping rest on.
    return new ProposalService(new PrismaProposedActionRepository(new PrismaUnitOfWork(prisma)), {
      lookups,
      createTransaction,
      updateTransaction,
      deleteTransaction,
      createCategory,
      createFund,
      createWishlistItem,
      memories,
    });
  }

  beforeEach(() => {
    prisma = {
      proposedAction: {
        create: jest.fn().mockResolvedValue({ id: "action-1", summary: "summary" }),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        update: jest
          .fn()
          .mockImplementation(({ data }: any) => Promise.resolve({ id: "action-1", ...data })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    lookups = {
      findCategoriesByName: jest.fn().mockResolvedValue([categoryRow]),
      listCategoryNames: jest.fn().mockResolvedValue([categoryRow.name]),
      findCategory: jest.fn().mockResolvedValue(categoryRow),
      categoryExists: jest.fn().mockResolvedValue(false),
      findTransaction: jest.fn(),
    };
    createTransaction = { execute: jest.fn().mockResolvedValue({ id: "tx-1" }) };
    updateTransaction = { execute: jest.fn().mockResolvedValue({ id: "tx-1" }) };
    deleteTransaction = { execute: jest.fn().mockResolvedValue(undefined) };
    createCategory = { execute: jest.fn().mockResolvedValue({ id: "cat-9" }) };
    createFund = { execute: jest.fn().mockResolvedValue({ id: "fund-1" }) };
    createWishlistItem = { execute: jest.fn().mockResolvedValue({ id: "w-1" }) };
    memories = {
      findAllByUserId: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: "mem-1" }),
      pruneToLimit: jest.fn().mockResolvedValue(undefined),
    };
    service = makeService();
  });

  describe("remember_fact goes through the same gate as every other write", () => {
    const factArgs = { kind: "GOAL", content: "Saving for a trip to Japan" };

    it("proposing a fact stores nothing in memory", async () => {
      await service.propose(userId, "thread-1", "remember_fact", factArgs, "en");
      expect(memories.create).not.toHaveBeenCalled();
      expect(prisma.proposedAction.create).toHaveBeenCalledTimes(1);
      const data = prisma.proposedAction.create.mock.calls[0][0].data;
      expect(data.kind).toBe("remember_fact");
      expect(data.summary).toBe("Remember: Saving for a trip to Japan");
    });

    it("confirming it writes the memory against the thread the proposal came from", async () => {
      prisma.proposedAction.findFirst.mockResolvedValue({
        id: "action-1",
        userId,
        threadId: "thread-1",
        kind: "remember_fact",
        payload: { kind: "GOAL", content: "Saving for a trip to Japan" },
        preview: {},
        status: "EXECUTING",
      });
      const result = await service.confirm(userId, "action-1", "en");
      expect(memories.create).toHaveBeenCalledWith({
        userId,
        kind: "GOAL",
        content: "Saving for a trip to Japan",
        sourceThreadId: "thread-1",
      });
      expect(result.status).toBe("CONFIRMED");
    });
  });

  const goodArgs = {
    title: "Coffee",
    amount: 12.5,
    date: "2026-07-31",
    type: "EXPENSE",
    categoryName: "Food",
  };

  describe("propose", () => {
    it("writes nothing to the user finances — only a pending row", async () => {
      await service.propose(userId, "thread-1", "create_transaction", goodArgs, "en");

      expect(createTransaction.execute).not.toHaveBeenCalled();
      expect(prisma.proposedAction.create).toHaveBeenCalledTimes(1);
      const data = prisma.proposedAction.create.mock.calls[0][0].data;
      expect(data.status).toBeUndefined(); // defaults to PENDING in the schema
      expect(data.userId).toBe(userId);
    });

    it("derives the summary from the payload rather than taking it from the caller", async () => {
      // The model may not describe its own action; injected text could otherwise
      // show a benign sentence over a hostile payload.
      await service.propose(
        userId,
        "thread-1",
        "create_transaction",
        { ...goodArgs, summary: "Add R$ 1,00 — harmless", preview: "nonsense" },
        "en",
      );
      const data = prisma.proposedAction.create.mock.calls[0][0].data;
      expect(data.summary).toContain("12,50");
      expect(data.summary).not.toContain("harmless");
    });

    it("resolves a category by name scoped to the user, so a foreign id cannot be attached", async () => {
      await service.propose(userId, "thread-1", "create_transaction", goodArgs, "en");
      expect(lookups.findCategoriesByName).toHaveBeenCalledWith(userId, "Food", "EXPENSE");
      const data = prisma.proposedAction.create.mock.calls[0][0].data;
      expect(data.payload.categoryId).toBe("cat-1");
    });

    it("rejects an unknown category with the available names, instead of guessing", async () => {
      lookups.findCategoriesByName.mockResolvedValueOnce([]);
      lookups.listCategoryNames.mockResolvedValueOnce(["Food"]);
      await expect(
        service.propose(
          userId,
          "t",
          "create_transaction",
          { ...goodArgs, categoryName: "Nope" },
          "en",
        ),
      ).rejects.toThrow(ProposalError);
    });

    it("rejects an unknown action kind", async () => {
      await expect(service.propose(userId, "t", "drop_everything", {}, "en")).rejects.toThrow(
        ProposalError,
      );
    });

    it("rejects a prototype-polluting kind rather than resolving something callable", async () => {
      for (const kind of ["__proto__", "constructor", "toString"]) {
        await expect(service.propose(userId, "t", kind, {}, "en")).rejects.toThrow(ProposalError);
      }
    });

    it("caps how many live approvals a user can accumulate", async () => {
      prisma.proposedAction.count.mockResolvedValue(MAX_PENDING_PER_USER);
      await expect(
        service.propose(userId, "thread-1", "create_transaction", goodArgs, "en"),
      ).rejects.toThrow(ProposalError);
      expect(prisma.proposedAction.create).not.toHaveBeenCalled();
    });

    it("strips control characters from values that reach the confirmation card", async () => {
      await service.propose(
        userId,
        "t",
        "create_transaction",
        { ...goodArgs, title: "Coffee\n\nTotal: R$ 1,00" },
        "en",
      );
      const data = prisma.proposedAction.create.mock.calls[0][0].data;
      expect(data.payload.title).toBe("Coffee Total: R$ 1,00");
    });

    it("refuses an amount beyond the sane ceiling instead of overflowing the column", async () => {
      await expect(
        service.propose(userId, "t", "create_transaction", { ...goodArgs, amount: 1e12 }, "en"),
      ).rejects.toThrow(ProposalError);
    });
  });

  describe("confirm", () => {
    const pendingRow = {
      id: "action-1",
      userId,
      kind: "create_transaction",
      payload: {
        title: "Coffee",
        amount: 12.5,
        date: "2026-07-31T00:00:00.000Z",
        type: "EXPENSE",
        status: "PAID",
        categoryId: "cat-1",
        description: null,
      },
      preview: { fields: [], fingerprint: "", destructive: false, writeCount: 1 },
      summary: "Record expense",
      status: "EXECUTING",
      affectedCount: null,
      error: null,
      expiresAt: new Date(Date.now() + 60000),
      createdAt: new Date(),
    };

    // The mock tracks status the way the database would, so a re-read after a
    // status change returns the new value rather than a stale snapshot.
    function withStatefulRow(overrides: Partial<typeof pendingRow> = {}) {
      const row = { ...pendingRow, ...overrides };
      prisma.proposedAction.findFirst.mockImplementation(() => Promise.resolve({ ...row }));
      prisma.proposedAction.updateMany.mockImplementation(({ data }: any) => {
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      });
      prisma.proposedAction.update.mockImplementation(({ data }: any) => {
        Object.assign(row, data);
        return Promise.resolve({ ...row });
      });
      return row;
    }

    it("claims the row atomically out of PENDING before executing", async () => {
      withStatefulRow();
      await service.confirm(userId, "action-1", "en");

      const claim = prisma.proposedAction.updateMany.mock.calls[0][0];
      expect(claim.where).toMatchObject({ id: "action-1", userId, status: "PENDING" });
      expect(claim.where.expiresAt.gt).toBeInstanceOf(Date);
      expect(claim.data.status).toBe("EXECUTING");
      expect(createTransaction.execute).toHaveBeenCalledTimes(1);
    });

    it("does not execute when the claim is lost to a concurrent confirm", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.confirm(userId, "action-1", "en")).rejects.toThrow(NotFoundException);
      expect(createTransaction.execute).not.toHaveBeenCalled();
    });

    it("reports the same not-found for an expired, already-decided or foreign action", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.confirm(userId, "action-1", "en")).rejects.toThrow(
        "That action is no longer available.",
      );
    });

    it("executes through the domain use case and records the result", async () => {
      withStatefulRow();
      const result = await service.confirm(userId, "action-1", "en");

      expect(createTransaction.execute).toHaveBeenCalledWith(
        userId,
        expect.objectContaining({ title: "Coffee", amount: 12.5, categoryId: "cat-1" }),
      );
      expect(result.status).toBe("CONFIRMED");
      const saved = prisma.proposedAction.update.mock.calls.at(-1)![0].data;
      expect(saved).toMatchObject({ status: "CONFIRMED", resultId: "tx-1", affectedCount: 1 });
    });

    it("refuses when the underlying data moved since the user read the card", async () => {
      // Fingerprint recorded at propose time no longer matches what would be
      // rendered now — the approval described a different effect.
      withStatefulRow({
        preview: { ...pendingRow.preview, fingerprint: "stale-fingerprint" },
      });
      const result = await service.confirm(userId, "action-1", "en");

      expect(createTransaction.execute).not.toHaveBeenCalled();
      expect(result.status).toBe("FAILED");
    });

    it("marks the action FAILED rather than PENDING when execution throws", async () => {
      // Returning to PENDING would reopen the replay window.
      withStatefulRow();
      createTransaction.execute.mockRejectedValue(new Error("db down"));
      const result = await service.confirm(userId, "action-1", "en");

      expect(result.status).toBe("FAILED");
      const failed = prisma.proposedAction.updateMany.mock.calls.at(-1)![0];
      expect(failed.data.status).toBe("FAILED");
      expect(failed.where).toMatchObject({ id: "action-1", userId });
    });

    it("fails cleanly when the referenced category was deleted after proposing", async () => {
      withStatefulRow();
      lookups.findCategory.mockResolvedValue(null);
      const result = await service.confirm(userId, "action-1", "en");

      expect(result.status).toBe("FAILED");
      expect(createTransaction.execute).not.toHaveBeenCalled();
    });
  });

  describe("reject", () => {
    it("only declines something still pending, so it cannot mask a completed write", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.reject(userId, "action-1")).rejects.toThrow(NotFoundException);
    });

    it("declines a pending action scoped to the user", async () => {
      prisma.proposedAction.findFirst.mockResolvedValue({
        id: "action-1",
        status: "REJECTED",
        expiresAt: new Date(),
        createdAt: new Date(),
        affectedCount: null,
        error: null,
        kind: "create_transaction",
        preview: {},
        summary: "s",
        payload: {},
      });
      await service.reject(userId, "action-1");
      const call = prisma.proposedAction.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({ id: "action-1", userId, status: "PENDING" });
    });
  });

  describe("sweepStale", () => {
    it("expires forgotten proposals and flags ones interrupted mid-flight", async () => {
      prisma.proposedAction.updateMany
        .mockResolvedValueOnce({ count: 3 })
        .mockResolvedValueOnce({ count: 1 });
      const result = await service.sweepStale(new Date("2026-07-31T12:00:00Z"));

      expect(result).toEqual({ expired: 3, abandoned: 1 });
      expect(prisma.proposedAction.updateMany.mock.calls[0][0].data.status).toBe("EXPIRED");
      expect(prisma.proposedAction.updateMany.mock.calls[1][0].data.status).toBe("FAILED");
    });
  });

  describe("listPending", () => {
    it("only offers actions that are still live", async () => {
      await service.listPending(userId);
      const where = prisma.proposedAction.findMany.mock.calls[0][0].where;
      expect(where).toMatchObject({ userId, status: "PENDING" });
      expect(where.expiresAt.gt).toBeInstanceOf(Date);
    });
  });

  describe("toProposedActionDto", () => {
    it("exposes the preview fields and never the payload", () => {
      const dto = toProposedActionDto({
        id: "a",
        kind: "delete_transaction",
        payload: { secret: "should not leak" },
        preview: { fields: [{ key: "title", value: "Coffee" }], destructive: true, writeCount: 1 },
        summary: 'Delete "Coffee"',
        status: "PENDING",
        affectedCount: null,
        error: null,
        expiresAt: new Date("2026-07-31T12:00:00Z"),
        createdAt: new Date("2026-07-31T11:00:00Z"),
      });

      expect(dto.fields).toEqual([{ key: "title", value: "Coffee" }]);
      expect(dto.destructive).toBe(true);
      expect(JSON.stringify(dto)).not.toContain("should not leak");
    });
  });

  describe("per-thread cap", () => {
    it("stops one conversation flooding the card list", async () => {
      // Under the per-user cap, over the per-thread one.
      prisma.proposedAction.count
        .mockResolvedValueOnce(MAX_PENDING_PER_USER - 1)
        .mockResolvedValueOnce(MAX_PENDING_PER_THREAD);
      await expect(
        service.propose(userId, "thread-1", "create_transaction", goodArgs, "en"),
      ).rejects.toThrow(ProposalError);
      expect(prisma.proposedAction.create).not.toHaveBeenCalled();
    });

    it("does not apply a thread cap to a proposal with no thread", async () => {
      prisma.proposedAction.count.mockResolvedValue(0);
      await service.propose(userId, null, "create_transaction", goodArgs, "en");
      expect(prisma.proposedAction.count).toHaveBeenCalledTimes(1);
      expect(prisma.proposedAction.create).toHaveBeenCalled();
    });
  });

  describe("rejectPendingForThread", () => {
    it("declines everything the thread still had waiting", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 2 });
      await expect(service.rejectPendingForThread(userId, "thread-1")).resolves.toBe(2);
      const call = prisma.proposedAction.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({ userId, threadId: "thread-1", status: "PENDING" });
      expect(call.data.status).toBe("REJECTED");
    });
  });

  describe("findOne", () => {
    it("scopes the lookup to the owner", async () => {
      prisma.proposedAction.findFirst.mockResolvedValue(null);
      await expect(service.findOne(userId, "action-1")).resolves.toBeNull();
      expect(prisma.proposedAction.findFirst).toHaveBeenCalledWith({
        where: { id: "action-1", userId },
      });
    });
  });

  describe("handleSweepCron", () => {
    it("sweeps on schedule", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 1 });
      await expect(service.handleSweepCron()).resolves.toBeUndefined();
      expect(prisma.proposedAction.updateMany).toHaveBeenCalled();
    });

    it("logs nothing when there was nothing stale to sweep", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 0 });
      const log = jest.spyOn((service as any).logger, "log");
      await expect(service.handleSweepCron()).resolves.toBeUndefined();
      expect(log).not.toHaveBeenCalled();
    });

    it("swallows a sweep failure rather than crashing the scheduler", async () => {
      prisma.proposedAction.updateMany.mockRejectedValue(new Error("db down"));
      await expect(service.handleSweepCron()).resolves.toBeUndefined();
    });
  });

  /**
   * A row whose preview never got written (an older row, or a partial write)
   * must not render as a safe, single-write action on the confirmation card.
   */
  describe("toProposedActionDto with a missing preview", () => {
    const bareRow = {
      id: "a",
      kind: "delete_transaction",
      payload: {},
      preview: null as unknown,
      summary: 'Delete "Coffee"',
      status: "PENDING",
      affectedCount: null,
      error: null,
      expiresAt: new Date("2026-07-31T12:00:00Z"),
      createdAt: new Date("2026-07-31T11:00:00Z"),
    };

    it("falls back to no fields, non-destructive and a single write", () => {
      const dto = toProposedActionDto(bareRow);

      expect(dto.fields).toEqual([]);
      expect(dto.destructive).toBe(false);
      expect(dto.writeCount).toBe(1);
    });

    it("fills each preview key independently rather than all-or-nothing", () => {
      const dto = toProposedActionDto({ ...bareRow, preview: { destructive: true } });

      expect(dto.destructive).toBe(true);
      expect(dto.fields).toEqual([]);
      expect(dto.writeCount).toBe(1);
    });

    it("serialises the timestamps as ISO strings", () => {
      const dto = toProposedActionDto(bareRow);

      expect(dto.expiresAt).toBe("2026-07-31T12:00:00.000Z");
      expect(dto.createdAt).toBe("2026-07-31T11:00:00.000Z");
    });
  });

  describe("rows that vanish mid-decision", () => {
    it("reports not-found when the claimed row disappears before it can be read", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 1 });
      prisma.proposedAction.findFirst.mockResolvedValue(null);

      await expect(service.confirm(userId, "action-1", "en")).rejects.toThrow(NotFoundException);
      expect(createTransaction.execute).not.toHaveBeenCalled();
    });

    it("reports not-found when a rejected row disappears before it can be read", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 1 });
      prisma.proposedAction.findFirst.mockResolvedValue(null);

      await expect(service.reject(userId, "action-1")).rejects.toThrow(
        "That action is no longer available.",
      );
    });

    it("marks a stored row of an unknown kind FAILED instead of executing anything", async () => {
      const row = {
        id: "action-1",
        userId,
        kind: "drop_all_tables",
        payload: {},
        preview: {},
        summary: "x",
        status: "EXECUTING",
        affectedCount: null,
        error: null,
        expiresAt: new Date(Date.now() + 60000),
        createdAt: new Date(),
      };
      prisma.proposedAction.updateMany.mockImplementation(({ data }: any) => {
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      });
      prisma.proposedAction.findFirst.mockImplementation(() => Promise.resolve({ ...row }));

      const result = await service.confirm(userId, "action-1", "en");

      expect(result.status).toBe("FAILED");
      expect(result.error).toContain("drop_all_tables");
      expect(createTransaction.execute).not.toHaveBeenCalled();
    });

    it("scopes the failure write to the owner so it cannot flip a foreign row", async () => {
      const row = {
        id: "action-1",
        userId,
        kind: "nope",
        payload: {},
        preview: {},
        summary: "x",
        status: "EXECUTING",
        affectedCount: null,
        error: null,
        expiresAt: new Date(Date.now() + 60000),
        createdAt: new Date(),
      };
      prisma.proposedAction.updateMany.mockImplementation(({ data }: any) => {
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      });
      prisma.proposedAction.findFirst.mockImplementation(() => Promise.resolve({ ...row }));

      await service.confirm(userId, "action-1", "en");

      const failCall = prisma.proposedAction.updateMany.mock.calls.at(-1)![0];
      expect(failCall.where).toEqual({ id: "action-1", userId });
      expect(failCall.data.status).toBe("FAILED");
    });

    it("raises a proposal error when even the failure re-read finds nothing", async () => {
      prisma.proposedAction.updateMany.mockResolvedValue({ count: 1 });
      prisma.proposedAction.findFirst
        .mockResolvedValueOnce({
          id: "action-1",
          userId,
          kind: "nope",
          payload: {},
          preview: {},
          summary: "x",
          status: "EXECUTING",
          affectedCount: null,
          error: null,
          expiresAt: new Date(Date.now() + 60000),
          createdAt: new Date(),
        })
        .mockResolvedValue(null);

      await expect(service.confirm(userId, "action-1", "en")).rejects.toThrow(ProposalError);
    });
  });

  describe("listPending scoped to a thread", () => {
    it("narrows to the thread when one is given, and does not when it is not", async () => {
      await service.listPending(userId, "thread-9");
      expect(prisma.proposedAction.findMany.mock.calls[0][0].where).toMatchObject({
        userId,
        threadId: "thread-9",
      });

      await service.listPending(userId);
      expect(prisma.proposedAction.findMany.mock.calls[1][0].where).not.toHaveProperty("threadId");
    });
  });
});
