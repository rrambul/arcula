import { PrismaFundSummaryDao } from "./prisma-fund-summary.dao";
import { PrismaUnitOfWork } from "../../../../infrastructure/unit-of-work/prisma-unit-of-work";

describe("PrismaFundSummaryDao", () => {
  let dao: PrismaFundSummaryDao;
  let mockPrisma: {
    fund: { aggregate: jest.Mock; count: jest.Mock };
    transaction: { aggregate: jest.Mock };
  };

  const mockUserId = "user-123";
  const june = {
    start: new Date("2026-06-01T00:00:00.000Z"),
    end: new Date("2026-06-30T23:59:59.999Z"),
  };

  beforeEach(() => {
    mockPrisma = {
      fund: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
        count: jest.fn().mockResolvedValue(0),
      },
      transaction: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
      },
    };
    dao = new PrismaFundSummaryDao(new PrismaUnitOfWork(mockPrisma as any));
  });

  it("returns each sum and count as a plain number", async () => {
    mockPrisma.fund.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 10000 } })
      .mockResolvedValueOnce({ _sum: { amount: 2000 } })
      .mockResolvedValueOnce({ _sum: { amount: 5000 } });
    mockPrisma.transaction.aggregate.mockResolvedValue({ _sum: { amount: 3000 } });
    mockPrisma.fund.count
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);

    await expect(dao.getMonthTotals(mockUserId, june)).resolves.toEqual({
      totalActive: 10000,
      totalPlanned: 2000,
      totalAllPlanned: 5000,
      totalSpent: 3000,
      activeCount: 3,
      plannedCount: 1,
      allPlannedCount: 2,
    });
  });

  it("turns an empty sum into 0", async () => {
    mockPrisma.fund.aggregate.mockResolvedValue({ _sum: { amount: null } });
    mockPrisma.transaction.aggregate.mockResolvedValue({ _sum: { amount: null } });

    const totals = await dao.getMonthTotals(mockUserId, june);

    expect(totals.totalActive).toBe(0);
    expect(totals.totalPlanned).toBe(0);
    expect(totals.totalAllPlanned).toBe(0);
    expect(totals.totalSpent).toBe(0);
  });

  describe("what each query actually asks the database for", () => {
    const junePlannedWhere = {
      userId: mockUserId,
      parentId: { not: null },
      isPlanned: true,
      date: { gte: june.start, lte: june.end },
    };

    it("sums and counts only parent funds as active — contributions are child rows and would double the total saved", async () => {
      await dao.getMonthTotals(mockUserId, june);

      expect(mockPrisma.fund.aggregate).toHaveBeenNthCalledWith(1, {
        where: { userId: mockUserId, parentId: null },
        _sum: { amount: true },
      });
      expect(mockPrisma.fund.count).toHaveBeenNthCalledWith(1, {
        where: { userId: mockUserId, parentId: null },
      });
    });

    it("takes the planned figures from contribution rows flagged planned, bounded by the month", async () => {
      await dao.getMonthTotals(mockUserId, june);

      expect(mockPrisma.fund.aggregate).toHaveBeenNthCalledWith(2, {
        where: junePlannedWhere,
        _sum: { amount: true },
      });
      expect(mockPrisma.fund.count).toHaveBeenNthCalledWith(2, { where: junePlannedWhere });
    });

    it("leaves the all-planned figures unbounded by month", async () => {
      await dao.getMonthTotals(mockUserId, june);

      const allPlannedWhere = { userId: mockUserId, parentId: { not: null }, isPlanned: true };
      expect(mockPrisma.fund.aggregate).toHaveBeenNthCalledWith(3, {
        where: allPlannedWhere,
        _sum: { amount: true },
      });
      expect(mockPrisma.fund.count).toHaveBeenNthCalledWith(3, { where: allPlannedWhere });
    });

    it("subtracts only spending tagged to a Cofrinho, inside the month", async () => {
      await dao.getMonthTotals(mockUserId, june);

      // Asserted key by key rather than as a whole clause: what this aggregate
      // does about transaction type is not settled, so it is left unpinned.
      const where = mockPrisma.transaction.aggregate.mock.calls[0]![0].where;
      expect(where.userId).toBe(mockUserId);
      expect(where.fundId).toEqual({ not: null });
      expect(where.date).toEqual({ gte: june.start, lte: june.end });
    });

    it("scopes every one of the seven reads to the requesting user", async () => {
      await dao.getMonthTotals("someone-else", june);

      const wheres = [
        ...mockPrisma.fund.aggregate.mock.calls,
        ...mockPrisma.fund.count.mock.calls,
        ...mockPrisma.transaction.aggregate.mock.calls,
      ].map((call) => call[0].where);

      expect(wheres).toHaveLength(7);
      for (const where of wheres) {
        expect(where.userId).toBe("someone-else");
      }
    });
  });
});
